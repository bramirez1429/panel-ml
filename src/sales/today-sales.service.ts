import { BadRequestException, Body, Controller, Get, Header, Injectable, Post, ServiceUnavailableException, UseGuards } from '@nestjs/common';
import type { SafeUser } from '../auth/domain/auth.models';
import { AccessTokenGuard } from '../auth/presentation/access-token.guard';
import { CurrentUser } from '../auth/presentation/current-user.decorator';
import { SupabaseService } from '../database/supabase.service';
import { WorkspaceRepository } from '../workspaces/workspace.repository';
import { MercadolibreTokenService } from '../mercadolibre/auth/mercadolibre-token.service';
import { MercadolibreApiService } from '../mercadolibre/shared/mercadolibre-api.service';
import { argentinaDay } from './sales-operations.service';
import { isObject, text } from './variant-normalization';

const PAGE = 50;
const MAX_ORDERS = 1000;
type LiveSale = { orderId: string; soldAt: string; title: string; quantity: number };

/** Valida una orden pagada y su fecha de confirmación en Argentina. */
export function parseTodaySale(raw: unknown, today: string): LiveSale | null {
  if (!isObject(raw) || raw.status !== 'paid') return null;
  const orderId = text(raw.id);
  const closed = text(raw.date_closed);
  if (!orderId || !/^[1-9]\d{0,39}$/.test(orderId) || !closed || !Number.isFinite(Date.parse(closed))) {
    throw new ServiceUnavailableException('Mercado Libre devolvió una venta sin identificador o fecha válida');
  }
  if (argentinaDay(new Date(closed)) !== today) return null;
  const lines = Array.isArray(raw.order_items) ? raw.order_items.filter(isObject) : [];
  if (!lines.length || lines.some(line => typeof line.quantity !== 'number' || !Number.isSafeInteger(line.quantity) || line.quantity <= 0)) {
    throw new ServiceUnavailableException('Mercado Libre devolvió una venta sin cantidades válidas');
  }
  const item = lines[0].item;
  return { orderId, soldAt: new Date(closed).toISOString(),
    title: isObject(item) ? text(item.title) ?? 'Pedido' : 'Pedido',
    quantity: lines.reduce((sum, line) => sum + Number(line.quantity), 0) };
}

@Injectable()
export class TodaySalesService {
  constructor(private readonly tokens: MercadolibreTokenService, private readonly api: MercadolibreApiService,
    private readonly supabase: SupabaseService, private readonly workspaces: WorkspaceRepository) {}

  /** Pagina la API del vendedor conectado, sin usar ventas históricas de Supabase como fuente. */
  private async live(userId: string, today: string) {
    return this.tokens.executeWithValidAccessToken(userId, async ({ connection, accessToken }) => {
      const orders = new Map<string, LiveSale>();
      const start = new Date(today + 'T00:00:00-03:00');
      const end = new Date(start.getTime() + 86400000);
      for (let offset = 0; offset < MAX_ORDERS; offset += PAGE) {
        const query = new URLSearchParams({ seller: String(connection.seller_id), 'order.status': 'paid',
          'order.date_closed.from': start.toISOString(), 'order.date_closed.to': end.toISOString(),
          sort: 'date_desc', offset: String(offset), limit: String(PAGE) });
        const raw = await this.api.get<unknown>('/orders/search?' + query, accessToken, undefined, { timeoutMs: 5000 });
        if (!isObject(raw) || !Array.isArray(raw.results)) throw new ServiceUnavailableException('Respuesta de ventas inválida');
        for (const entry of raw.results) {
          if (!isObject(entry)) throw new ServiceUnavailableException('Orden inválida');
          const sale = parseTodaySale(entry, today);
          if (sale) orders.set(sale.orderId, sale);
        }
        const total = isObject(raw.paging) ? raw.paging.total : undefined;
        if (typeof total === 'number' && offset + PAGE >= total || raw.results.length < PAGE) {
          return [...orders.values()].sort((a, b) => b.soldAt.localeCompare(a.soldAt));
        }
      }
      throw new ServiceUnavailableException('Se alcanzó el límite de consulta de ventas del día');
    });
  }

  /** Devuelve las ventas reales y consulta únicamente sus marcas de lectura. */
  async list(userId: string) {
    const today = argentinaDay(new Date());
    const [orders, workspace] = await Promise.all([this.live(userId, today), this.workspaces.findWorkspaceByUserId(userId)]);
    const seen = new Set<string>();
    for (let offset = 0; offset < orders.length; offset += 100) {
      const ids = orders.slice(offset, offset + 100).map(order => order.orderId);
      const { data, error } = await this.supabase.getClient().from('sales_notification_reads')
        .select('external_order_id').eq('workspace_id', workspace.id).eq('user_id', userId)
        .eq('channel', 'MERCADOLIBRE').in('external_order_id', ids);
      if (error || !data) throw new ServiceUnavailableException('No se pudieron consultar las notificaciones');
      data.forEach(row => seen.add(row.external_order_id));
    }
    return { today, fetchedAt: new Date().toISOString(), orders: orders.map(order => ({ ...order, unread: !seen.has(order.orderId) })) };
  }

  /** Marca como vistos solo los pedidos del día verificados para esta cuenta. */
  async read(userId: string, ids: string[]) {
    const [orders, workspace] = await Promise.all([this.live(userId, argentinaDay(new Date())), this.workspaces.findWorkspaceByUserId(userId)]);
    const requested = new Set(ids);
    const rows = orders.filter(order => requested.has(order.orderId)).map(order => ({
      user_id: userId, workspace_id: workspace.id, channel: 'MERCADOLIBRE' as const,
      external_order_id: order.orderId, read_at: new Date().toISOString(),
    }));
    if (rows.length) {
      const { error } = await this.supabase.getClient().from('sales_notification_reads')
        .upsert(rows, { onConflict: 'user_id,workspace_id,channel,external_order_id' });
      if (error) throw new ServiceUnavailableException('No se pudieron guardar los avisos leídos');
    }
    return { read: rows.map(row => row.external_order_id) };
  }
}

@Controller('sales/today')
@UseGuards(AccessTokenGuard)
export class TodaySalesController {
  constructor(private readonly sales: TodaySalesService) {}

  /** Consulta autenticada de las ventas del calendario argentino. */
  @Get()
  @Header('Cache-Control', 'private, no-store')
  list(@CurrentUser() user: SafeUser) { return this.sales.list(user.id); }

  /** Valida el lote antes de persistir las marcas de lectura del usuario. */
  @Post('read')
  read(@CurrentUser() user: SafeUser, @Body() input: unknown) {
    if (!isObject(input) || !Array.isArray(input.ids) || input.ids.length > MAX_ORDERS ||
      input.ids.some(id => typeof id !== 'string' || !/^[1-9]\d{0,39}$/.test(id))) throw new BadRequestException('Pedidos inválidos');
    return this.sales.read(user.id, input.ids as string[]);
  }
}
