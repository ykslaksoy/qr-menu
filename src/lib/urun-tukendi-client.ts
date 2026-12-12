/** Garson / panel: sunucuda tükendi bayrağını güncelle. */
export async function urunTukendiSunucu(
  slug: string,
  urunId: string,
  tukendi: boolean,
): Promise<{ ok: boolean; hata?: string }> {
  const yanit = await fetch(`/api/m/${slug}/urun`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ urunId, tukendi }),
  });
  const json = (await yanit.json()) as { hata?: string };
  if (!yanit.ok) return { ok: false, hata: json.hata ?? "Kaydedilemedi" };
  return { ok: true };
}