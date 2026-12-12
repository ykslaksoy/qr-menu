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