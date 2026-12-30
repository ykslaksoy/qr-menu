export const VARSAYILAN_KONUM_METRE = 75;
export const MIN_KONUM_METRE = 30;
export const MAX_KONUM_METRE = 300;

export function isletmeKonumTanimli(konum?: { lat: number; lng: number } | null): boolean {
  if (!konum) return false;
  if (!Number.isFinite(konum.lat) || !Number.isFinite(konum.lng)) return false;
  return !(konum.lat === 0 && konum.lng === 0);
}

export function konumMetreSinirla(metre: number): number {
  return Math.min(MAX_KONUM_METRE, Math.max(MIN_KONUM_METRE, Math.round(metre) || VARSAYILAN_KONUM_METRE));
}

export function konumOzetMetin(konum: { lat: number; lng: number; metre?: number }): string {
  const m = konum.metre ?? VARSAYILAN_KONUM_METRE;
  return `${konum.lat.toFixed(5)}°, ${konum.lng.toFixed(5)}° · kabul ${m} m`;
}

/** İki koordinat arası mesafe (metre). */
export function mesafeMetre(lat1: number, lng1: number, lat2: number, lng2: number) {
  const r = 6_371_000;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function konumYeterliMi(
  konum: { lat: number; lng: number },
  hedef: { lat: number; lng: number; metre: number },
) {
  return mesafeMetre(konum.lat, konum.lng, hedef.lat, hedef.lng) <= hedef.metre;
}