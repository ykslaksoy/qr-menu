import { NextResponse } from "next/server";
import { isletmeAtomikGuncelle, isletmePersonelKontrol, isletmeSlugIleGetir } from "@/lib/auth-server";
import { canliYayin } from "@/lib/canli-bus";
import {
  gununHediyeleriAktif,
  hediyeKullan,
  istanbulGun,
  sadakatGunBakim,
  sadakatMusteriOzet,
  sadakatUyeKaydet,
  telefonGecerliMi,
  telefonNormalize,
  varsayilanSadakatAyarlari,
  type SadakatAyarlari,
} from "@/lib/sadakat";

type Params = { params: Promise<{ slug: string }> };

export async function GET(req: Request, { params }: Params) {
  const { slug } = await params;
  const mevcut = await isletmeSlugIleGetir(slug);
  if (!mevcut) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });

  const url = new URL(req.url);
  const telefon = url.searchParams.get("telefon");
  const gunBakimli = sadakatGunBakim(mevcut.isletme);
  if (gunBakimli !== mevcut.isletme) {
    await isletmeAtomikGuncelle(slug, () => gunBakimli);
  }

  if (telefon) {
    if (!telefonGecerliMi(telefon)) {
      return NextResponse.json({ hata: "Geçerli telefon girin" }, { status: 400 });
    }
    const ozet = sadakatMusteriOzet(gunBakimli, telefon);
    return NextResponse.json({
      kayitli: Boolean(gunBakimli.sadakatUyeler?.[telefonNormalize(telefon)]?.kvkkOnay),
      ozet,
    });
  }

  const yetki = await isletmePersonelKontrol(slug, ["yonetici", "garson"]);
  if (!yetki) return NextResponse.json({ hata: "Yetki gerekli" }, { status: 401 });

  const s = gunBakimli.sadakat ?? varsayilanSadakatAyarlari();
  return NextResponse.json({
    sadakat: s,
    gununHediyeUrunIds: gununHediyeleriAktif(gunBakimli),
    uyeSayisi: Object.keys(gunBakimli.sadakatUyeler ?? {}).length,
  });
}

export async function POST(req: Request, { params }: Params) {
  const { slug } = await params;
  const body = (await req.json()) as {
    islem?: "kayit" | "hediye";
    telefon?: string;
    kvkkOnay?: boolean;
    kampanyaKey?: string;
    urunId?: string;
    masaId?: string;
    siparisId?: string;
  };

  const mevcut = await isletmeSlugIleGetir(slug);
  if (!mevcut) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });

  if (body.islem === "hediye") {
    const yetki = await isletmePersonelKontrol(slug, ["yonetici", "garson"]);
    if (!yetki) return NextResponse.json({ hata: "Garson oturumu gerekli" }, { status: 401 });
    if (!body.telefon || !body.masaId) {
      return NextResponse.json({ hata: "telefon ve masaId gerekli" }, { status: 400 });
    }
    try {
      const kayit = await isletmeAtomikGuncelle(slug, (i) => {
        const bakim = sadakatGunBakim(i);
        const sonuc = hediyeKullan(bakim, body.telefon!, {
          kampanyaKey: body.kampanyaKey,
          urunId: body.urunId,
          masaId: body.masaId!,
          siparisId: body.siparisId,
        });
        if (sonuc.hata) throw new Error(sonuc.hata);
        return sonuc.isletme;
      });
      if (!kayit) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });
      canliYayin(slug, { tur: "siparis", ts: Date.now() });
      const ozet = sadakatMusteriOzet(kayit.isletme, body.telefon);
      return NextResponse.json({ ok: true, ozet });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Hediye eklenemedi";
      return NextResponse.json({ hata: msg }, { status: 400 });
    }
  }

  if (!body.telefon) return NextResponse.json({ hata: "telefon gerekli" }, { status: 400 });
  try {
    const kayit = await isletmeAtomikGuncelle(slug, (i) => {
      const bakim = sadakatGunBakim(i);
      const sonuc = sadakatUyeKaydet(bakim, body.telefon!, Boolean(body.kvkkOnay));
      if (sonuc.hata) throw new Error(sonuc.hata);
      return sonuc.isletme;
    });
    if (!kayit) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });
    const ozet = sadakatMusteriOzet(kayit.isletme, body.telefon);
    return NextResponse.json({ ok: true, ozet });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Kayıt başarısız";
    return NextResponse.json({ hata: msg }, { status: 400 });
  }
}

export async function PATCH(req: Request, { params }: Params) {
  const { slug } = await params;
  const yetki = await isletmePersonelKontrol(slug, ["yonetici", "garson"]);
  if (!yetki) return NextResponse.json({ hata: "Yetki gerekli" }, { status: 401 });

  const body = (await req.json()) as {
    sadakat?: Partial<SadakatAyarlari>;
    gununHediyeUrunIds?: string[] | null;
  };

  const kayit = await isletmeAtomikGuncelle(slug, (i) => {
    const onceki = sadakatGunBakim(i).sadakat ?? varsayilanSadakatAyarlari();
    let sadakat: SadakatAyarlari = { ...onceki, ...(body.sadakat ?? {}) };

    if (body.gununHediyeUrunIds !== undefined) {
      const ids = (body.gununHediyeUrunIds ?? []).filter(Boolean);
      if (ids.length === 0) {
        sadakat = { ...sadakat, gununHediyeUrunIds: undefined, gununHediyeGun: undefined };
      } else {
        sadakat = {
          ...sadakat,
          gununHediyeUrunIds: ids,
          gununHediyeGun: istanbulGun(),
        };
      }
    }

    return { ...i, sadakat };
  });
  if (!kayit) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });
  return NextResponse.json({
    ok: true,
    sadakat: kayit.isletme.sadakat,
    gununHediyeUrunIds: gununHediyeleriAktif(kayit.isletme),
  });
}