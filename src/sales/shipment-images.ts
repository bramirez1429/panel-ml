import { MercadolibreApiService } from '../mercadolibre/shared/mercadolibre-api.service';
import { isObject, text } from './variant-normalization';

type ImageLine = { itemId: string | null; variationId: string | null; imageUrl: string | null };

/** Normaliza solo imágenes de URL web y convierte los enlaces de ML a HTTPS. */
export function secureShipmentImage(value: unknown): string | null {
  const candidate = text(value);
  if (!candidate) return null;
  try {
    const url = new URL(candidate);
    if (url.protocol === 'http:' && (url.hostname === 'mlstatic.com' || url.hostname.endsWith('.mlstatic.com'))) url.protocol = 'https:';
    return url.protocol === 'https:' && !url.username && !url.password ? url.toString() : null;
  } catch { return null; }
}

/** Busca primero la fotografía de la variante y luego la general de la publicación. */
export function shipmentItemImage(raw: Record<string, unknown>, line: ImageLine): string | null {
  const pictures = Array.isArray(raw.pictures) ? raw.pictures.filter(isObject) : [];
  const variants = Array.isArray(raw.variations) ? raw.variations.filter(isObject) : [];
  const variation = line.variationId ? variants.find(v => String(v.id) === line.variationId) : undefined;
  const ids = Array.isArray(variation?.picture_ids) ? variation.picture_ids.map(String) : [];
  const pictureUrl = (picture: Record<string, unknown>) =>
    secureShipmentImage(picture.secure_url) ?? secureShipmentImage(picture.url);
  const variantImage = ids.flatMap(id => pictures.filter(p => String(p.id) === id)).map(pictureUrl).find(Boolean);
  const generic = pictures.map(pictureUrl).find(Boolean) ?? secureShipmentImage(raw.secure_thumbnail) ?? secureShipmentImage(raw.thumbnail);
  return variantImage ?? secureShipmentImage(line.imageUrl) ?? generic ?? null;
}

/** Recupera imágenes reales en lotes, sin exponer tokens ni hacer fallar la consulta de envíos. */
export async function enrichShipmentImages(api: MercadolibreApiService, accessToken: string, lines: ImageLine[], until: number) {
  for (const line of lines) line.imageUrl = secureShipmentImage(line.imageUrl);
  const ids = [...new Set(lines.flatMap(line => line.itemId && /^MLA\d+$/.test(line.itemId) ? [line.itemId] : []))];
  const batches: string[][] = [];
  for (let index = 0; index < ids.length; index += 20) batches.push(ids.slice(index, index + 20));
  const items = new Map<string, Record<string, unknown>>();
  for (let index = 0; index < batches.length && Date.now() < until - 4000; index += 3) {
    await Promise.allSettled(batches.slice(index, index + 3).map(async batch => {
      const params = new URLSearchParams({ ids: batch.join(',') });
      const response = await api.get<unknown>('/items?' + params.toString(), accessToken, undefined, { timeoutMs: 3500 });
      if (!Array.isArray(response)) return;
      for (const entry of response) {
        if (!isObject(entry) || entry.code !== 200 || !isObject(entry.body)) continue;
        const id = text(entry.body.id);
        if (id && batch.includes(id)) items.set(id, entry.body);
      }
    }));
  }
  for (const line of lines) {
    const item = line.itemId ? items.get(line.itemId) : undefined;
    if (item) line.imageUrl = shipmentItemImage(item, line);
  }
}

/** Devuelve candidatos únicos, con prioridad para las fotos de la variante. */
export function shipmentImageCandidates(raw: Record<string, unknown>, variationId: string | null): string[] {
  const pictures = Array.isArray(raw.pictures) ? raw.pictures.filter(isObject) : [];
  const variations = Array.isArray(raw.variations) ? raw.variations.filter(isObject) : [];
  const variant = variationId ? variations.find(v => String(v.id) === variationId) : undefined;
  const ids = Array.isArray(variant?.picture_ids) ? variant.picture_ids.map(String) : [];
  const ordered = [...ids.flatMap(id => pictures.filter(p => String(p.id) === id)), ...pictures];
  const urls = ordered.flatMap(p => [secureShipmentImage(p.secure_url), secureShipmentImage(p.url)]);
  urls.push(secureShipmentImage(raw.secure_thumbnail), secureShipmentImage(raw.thumbnail));
  return [...new Set(urls.filter((url): url is string => Boolean(url)))];
}
