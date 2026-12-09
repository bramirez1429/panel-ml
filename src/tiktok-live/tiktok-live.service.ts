import { BadRequestException, ConflictException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { SupabaseService } from '../database/supabase.service';
import { WorkspaceRepository } from '../workspaces/workspace.repository';
import { LiveOrderDto, UpdateLiveOrderDto } from './live-order.dto';
import type { TikTokLiveOrderRow } from '../database/database.types';

@Injectable()
export class TikTokLiveService {
  constructor(private readonly supabase: SupabaseService, private readonly workspaces: WorkspaceRepository) {}

  async list(userId: string) {
    const { id } = await this.workspaces.findWorkspaceByUserId(userId);
    const orders: TikTokLiveOrderRow[] = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await this.supabase.getClient().from('tiktok_live_orders')
        .select('*').eq('workspace_id', id).order('id', { ascending: false }).range(offset, offset + 499);
      if (error || !data) throw new ServiceUnavailableException('No se pudieron cargar los pedidos.');
      orders.push(...data);
      if (data.length < 500) return orders;
    }
  }

  private normalize(order: LiveOrderDto): LiveOrderDto {
    const customer_name = order.customer_name.trim();
    if (!customer_name) throw new BadRequestException('Ingresá el nombre de la clienta.');
    if ((order.shipping_method === 'PENDING' || order.shipping_method === 'PICKUP') && order.shipping_amount !== 0) {
      throw new BadRequestException('El envío pendiente o retiro no tiene costo.');
    }
    return { ...order, customer_name };
  }

  async create(userId: string, order: LiveOrderDto) {
    const { id } = await this.workspaces.findWorkspaceByUserId(userId);
    const { data, error } = await this.supabase.getClient().from('tiktok_live_orders')
      .insert({ ...this.normalize(order), workspace_id: id }).select('*').single();
    if (error || !data) throw new ServiceUnavailableException('No se pudo guardar el pedido.');
    return data;
  }

  async update(userId: string, orderId: number, input: UpdateLiveOrderDto) {
    if (!Number.isSafeInteger(orderId) || orderId < 1) throw new BadRequestException('Pedido inválido.');
    const { id } = await this.workspaces.findWorkspaceByUserId(userId);
    const { revision, ...order } = input;
    const { data, error } = await this.supabase.getClient().from('tiktok_live_orders')
      .update({ ...this.normalize(order), revision: revision + 1, updated_at: new Date().toISOString() })
      .eq('workspace_id', id).eq('id', orderId).eq('revision', revision).select('*').maybeSingle();
    if (error) throw new ServiceUnavailableException('No se pudo actualizar el pedido.');
    if (!data) throw new ConflictException('El pedido cambió o no está disponible. Recargá la tabla antes de editarlo.');
    return data;
  }
}
