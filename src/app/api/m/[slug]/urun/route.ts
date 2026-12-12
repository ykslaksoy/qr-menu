import { NextResponse } from "next/server";
import { isletmeAtomikGuncelle, isletmePersonelKontrol } from "@/lib/auth-server";
import { canliYayin } from "@/lib/canli-bus";
import { urunTukendiAyarla } from "@/lib/store";

type Params = { params: Promise<{ slug: string }> };

export async function PATCH(req: Request, { params }: Params) {
  const { slug } = await params;
  const yetki = await isletmePersonelKontrol(slug, ["yonetici", "garson"]);
  if (!yetki) {
    return NextResponse.json({ hata: "Personel oturumu gerekli" }, { status: 401 });
  }

  const body = (await req.json()) as { urunId?: string; tukendi?: boolean };
  if (!body.urunId || typeof body.tukendi !== "boolean") {
    return NextResponse.json({ hata: "urunId ve tukendi (boolean) gerekli" }, { status: 400 });
  }

  const urun = yetki.efektif.isletme.urunler.find((u) => u.id === body.urunId);
  if (!urun) return NextResponse.json({ hata: "Ürün bulunamadı" }, { status: 404 });

  const kayit = await isletmeAtomikGuncelle(slug, (i) =>
    urunTukendiAyarla(i, body.urunId!, body.tukendi!),
  );
  if (!kayit) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });

  canliYayin(slug, { tur: "menu_guncelle", ts: Date.now() });

  const guncel = kayit.isletme.urunler.find((u) => u.id === body.urunId);
  return NextResponse.json({
    ok: true,
    urunId: body.urunId,
    tukendi: Boolean(guncel && (guncel.tukendi || (guncel.stokTakibi && guncel.kalanAdet <= 0))),
  });
}