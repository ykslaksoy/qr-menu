import { NextResponse } from "next/server";
import {
  aktifAnlikKampanya,
  anlikKampanyaBaslat,
  anlikKampanyaDurdur,
  anlikKampanyaBakim,
  kampanyaPushGonderilebilirMi,
  kampanyaPushSayacArtir,
  KAMPANYA_PUSH_GUNLUK_LIMIT,
  musteriKampanyaPayload,
  pushAboneSayisi,
  type AnlikKampanyaBaslatGirdi,
} from "@/lib/anlik-kampanya";
import { canliYayin } from "@/lib/canli-bus";
import { isletmeAtomikGuncelle, isletmePersonelKontrol, isletmeSlugIleGetir } from "@/lib/auth-server";
import { istanbulGun } from "@/lib/sadakat";
import type { Isletme } from "@/lib/store";
import { kampanyaPushGonder, vapidPublicKey, vapidYapilandirildi } from "@/lib/web-push";

type Params = { params: Promise<{ slug: string }> };

function pushGunlukKalan(isletme: Isletme) {
  const gun = isletme.kampanyaPushGunluk;
  const tarih = istanbulGun();
  const adet = gun?.tarih === tarih ? gun.adet : 0;
  return Math.max(0, KAMPANYA_PUSH_GUNLUK_LIMIT - adet);
}

export async function GET(_req: Request, { params }: Params) {
  const { slug } = await params;
  const mevcut = await isletmeSlugIleGetir(slug);
  if (!mevcut) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });

  const yetki = await isletmePersonelKontrol(slug, ["yonetici", "garson"]);
  const i = anlikKampanyaBakim(mevcut.isletme);
  const aktif = aktifAnlikKampanya(i);
  return NextResponse.json({
    aktif: aktif ? musteriKampanyaPayload(aktif, i) : null,
    push: {
      yapilandirildi: vapidYapilandirildi(),
      publicKey: vapidPublicKey(),
      aboneSayisi: pushAboneSayisi(i),
      gunlukKalan: yetki ? pushGunlukKalan(i) : undefined,
    },
  });
}

export async function POST(req: Request, { params }: Params) {
  const { slug } = await params;
  const yetki = await isletmePersonelKontrol(slug, ["yonetici", "garson"]);
  if (!yetki) return NextResponse.json({ hata: "Yetki gerekli" }, { status: 401 });

  const body = (await req.json()) as {
    islem?: "baslat" | "durdur";
    bildirimPush?: boolean;
    kampanya?: AnlikKampanyaBaslatGirdi;
  };

  if (body.islem === "durdur") {
    const onceki = await isletmeSlugIleGetir(slug);
    const oncekiId = onceki?.isletme.anlikKampanya?.id;
    try {
      const kayit = await isletmeAtomikGuncelle(slug, (i) => anlikKampanyaDurdur(i));
      if (!kayit) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });
      canliYayin(slug, { tur: "kampanya_bitir", kampanyaId: oncekiId, ts: Date.now() });
      canliYayin(slug, { tur: "menu_guncelle", ts: Date.now() });
      return NextResponse.json({ ok: true, aktif: null });
    } catch {
      return NextResponse.json({ hata: "Durdurulamadı" }, { status: 409 });
    }
  }

  if (body.islem !== "baslat" || !body.kampanya) {
    return NextResponse.json({ hata: "Geçersiz istek" }, { status: 400 });
  }

  let pushSonuc: { gonderilen: number; atlandi?: string } = { gonderilen: 0 };

  try {
    const kayit = await isletmeAtomikGuncelle(slug, (i) => {
      const bakimli = anlikKampanyaBakim(i);
      const sonuc = anlikKampanyaBaslat(bakimli, body.kampanya!);
      if (sonuc.hata) throw new Error(sonuc.hata);
      return sonuc.isletme;
    });
    if (!kayit) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });

    const kampanya = aktifAnlikKampanya(kayit.isletme);
    if (!kampanya) return NextResponse.json({ hata: "Kampanya oluşturulamadı" }, { status: 500 });

    const payload = musteriKampanyaPayload(kampanya, kayit.isletme);
    const mesaj = `${kampanya.ad} — ${payload.alUrunAd}`;
    canliYayin(slug, {
      tur: "kampanya_basla",
      kampanyaId: kampanya.id,
      ad: kampanya.ad,
      mesaj,
      ts: Date.now(),
    });
    canliYayin(slug, { tur: "menu_guncelle", ts: Date.now() });

    if (body.bildirimPush !== false && vapidYapilandirildi()) {
      let isletmePush = kayit.isletme;
      if (kampanyaPushGonderilebilirMi(isletmePush)) {
        const aboneler = (isletmePush.pushAboneler ?? []).filter((a) => a.kvkkTicariOnay);
        const { gonderilen } = await kampanyaPushGonder(aboneler, {
          title: `${isletmePush.kafeAdi} — kampanya`,
          body: mesaj,
          slug,
          kampanyaId: kampanya.id,
        });
        isletmePush = kampanyaPushSayacArtir(isletmePush);
        await isletmeAtomikGuncelle(slug, () => isletmePush);
        pushSonuc = { gonderilen };
      } else {
        pushSonuc = { gonderilen: 0, atlandi: "gunluk_limit" };
      }
    }

    return NextResponse.json({
      ok: true,
      aktif: payload,
      push: pushSonuc,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Başlatılamadı";
    return NextResponse.json({ hata: msg }, { status: 400 });
  }
}