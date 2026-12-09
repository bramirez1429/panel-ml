import { BadRequestException, ConflictException, ForbiddenException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { SupabaseService } from '../database/supabase.service';
import { WorkspaceRepository } from '../workspaces/workspace.repository';

@Injectable()
export class FlexShippingPricesService {
  constructor(private readonly supabase: SupabaseService, private readonly workspaces: WorkspaceRepository) {}

  private async access(userId: string) {
    const workspace = await this.workspaces.findWorkspaceByUserId(userId);
    if (workspace.slug !== 'sael') throw new ForbiddenException('Tarifario no disponible.');
    const { data, error } = await this.supabase.getClient().from('flex_shipping_price_editors')
      .select('user_id').eq('workspace_id', workspace.id).eq('user_id', userId).maybeSingle();
    if (error) throw new ServiceUnavailableException('No se pudieron verificar los permisos.');
    return { workspaceId: workspace.id, canEdit: data !== null };
  }

  async list(userId: string) {
    const { workspaceId, canEdit } = await this.access(userId);
    const { data, error } = await this.supabase.getClient().from('flex_shipping_prices')
      .select('position,zone,locality,amount,revision').eq('workspace_id', workspaceId).order('position');
    if (error || !data) throw new ServiceUnavailableException('No se pudo cargar el tarifario.');
    return { canEdit, rows: data };
  }

  async update(userId: string, position: number, amount: number, revision: number) {
    const { workspaceId, canEdit } = await this.access(userId);
    if (!canEdit) throw new ForbiddenException('Solo el editor autorizado puede modificar el tarifario.');
    if (!Number.isSafeInteger(position) || position < 1) throw new BadRequestException('Fila inválida.');
    const { data, error } = await this.supabase.getClient().from('flex_shipping_prices')
      .update({ amount, revision: revision + 1, updated_at: new Date().toISOString() })
      .eq('workspace_id', workspaceId).eq('position', position).eq('revision', revision)
      .select('position,zone,locality,amount,revision').maybeSingle();
    if (error) throw new ServiceUnavailableException('No se pudo guardar el precio.');
    if (!data) throw new ConflictException('El precio cambió. Recargá el tarifario.');
    return data;
  }
}
