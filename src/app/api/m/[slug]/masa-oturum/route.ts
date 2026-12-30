import { NextResponse } from "next/server";
import {
  isletmeAtomikGuncelle,
  isletmePersonelKontrol,
  isletmeSlugIleGetir,
} from "@/lib/auth-server";
import { canliYayinMasa } from "@/lib/sorumlu-masa";
import { donenQrTokenCoz, donenQrTokenUret } from "@/lib/masa-imza";
import { isletmeKonumTanimli, konumYeterliMi } from "@/lib/masa-konum";
import { garsonKaynakFromUser } from "@/lib/personel-gorunen-ad";
import { masaAcikItirazlar } from "@/lib/dijital-adisyon";
import {
  bekleyenTemizle,
  garsonBekleyenTalepler,
  masaCihazKatilTalebi,
  masaCihazKontrol,
  masaGarsonCihazOnayla,
  masaGarsonTalepReddet,
  masaGuvenlikAl,
  masaHesapYenidenAc,
  masaOturumAc,
  masaOturumKapat,
  masaPinDene,
  type PinSonuc,
  masaSiparisTalebiOlustur,
  masaTalepUstlen,
  masaKatilQrIleKatil,
  masaKatilQrUret,
  masaOturumBakim,
  masaOturumBirlestir,
  masaOturumVeSiparisTasi,
  masaTaramaKaydet,
  masaYeniCihazRozetiKaldir,
} from "@/lib/masa-oturum";

type Params = { params: Promise<{ slug: string }> };

export async function GET(req: Request, { params }: Params) {
  const { slug } = await params;
  const mevcut = await isletmeSlugIleGetir(slug);
  if (!mevcut) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });

  const url = new URL(req.url);
  const masaId = url.searchParams.get("masaId");
  const cihazId = url.searchParams.get("cihazId");
  const garson = url.searchParams.get("garson") === "1";

  if (garson) {
    const yetki = await isletmePersonelKontrol(slug, ["yonetici", "garson"]);
    if (!yetki) return NextResponse.json({ hata: "Garson oturumu gerekli" }, { status: 401 });
    const kayit = await isletmeAtomikGuncelle(slug, (i) => masaOturumBakim(i));
    const isletme = kayit?.isletme ?? yetki.efektif.isletme;
    const garsonKimlik = garsonKaynakFromUser(yetki.user);
    return NextResponse.json({
      talepler: garsonBekleyenTalepler(isletme),
      itirazlar: masaAcikItirazlar(isletme),
      ayarlar: masaGuvenlikAl(isletme),
      personel: { id: garsonKimlik.userId, ad: garsonKimlik.ad },
    });
  }

  if (url.searchParams.get("donenQr") === "1" && masaId) {
    const token = donenQrTokenUret(slug, masaId);
    return NextResponse.json({ token, gecerlilikSn: 30 });
  }

  if (url.searchParams.get("katilQr") === "1" && masaId && cihazId) {
    const kontrol = masaCihazKontrol(mevcut.isletme, masaId, cihazId);
    const birincil =
      kontrol.durum === "izinli" && "birincilCihaz" in kontrol && kontrol.birincilCihaz;
    if (!birincil) {
      return NextResponse.json({ hata: "Yalnızca birincil cihaz katıl QR üretebilir" }, { status: 403 });
    }
    const origin = new URL(req.url).origin;
    const qr = masaKatilQrUret(mevcut.isletme, slug, masaId, origin);
    if (!qr) return NextResponse.json({ hata: "Aktif oturum yok" }, { status: 404 });
    return NextResponse.json(qr);
  }

  if (!masaId || !cihazId) {
    return NextResponse.json({ hata: "masaId ve cihazId gerekli" }, { status: 400 });
  }

  const g = masaGuvenlikAl(mevcut.isletme);
  const sonuc = masaCihazKontrol(mevcut.isletme, masaId, cihazId);
  const m = g.masalar[masaId];

  return NextResponse.json({
    ...sonuc,
    aktif: g.aktif,
    masaDurum: m?.durum ?? "kapali",
    guvenlikModu: g.guvenlikModu ?? "garson_onay",
  });
}

export async function POST(req: Request, { params }: Params) {
  const { slug } = await params;
  const body = (await req.json()) as {
    islem: string;
    masaId: string;
    cihazId?: string;
    pin?: string;
    donenQrToken?: string;
    katilQrToken?: string;
    konum?: { lat: number; lng: number };
    hedefMasaId?: string;
  };

  if (!body.masaId) return NextResponse.json({ hata: "masaId gerekli" }, { status: 400 });

  const personelIslemler = new Set([
    "garson-ac",
    "garson-kapat",
    "garson-onay",
    "garson-red",
    "talep-ustlen",
    "hesap-yeniden-ac",
    "yeni-cihaz-temizle",
    "masa-tasi",
    "masa-birlestir",
  ]);

  if (body.islem === "tarama" && body.cihazId) {
    const mevcut = await isletmeSlugIleGetir(slug);
    if (!mevcut) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });

    let skipOnay = false;
    if (body.donenQrToken) {
      const coz = donenQrTokenCoz(body.donenQrToken);
      if (coz?.slug === slug && coz.masaId === body.masaId) {
        skipOnay = Boolean(masaGuvenlikAl(mevcut.isletme).donenQrOnayAtla);
      }
    }

    let oturumKodu = "";
    let token = "";
    let katilOk = false;
    const kayit = await isletmeAtomikGuncelle(slug, (i) => {
      const tarama = masaTaramaKaydet(i, body.masaId, body.cihazId!, slug);
      oturumKodu = tarama.oturumKodu;
      token = tarama.token;
      let guncel = tarama.isletme;
      if (skipOnay && masaGuvenlikAl(guncel).aktif) {
        guncel = masaOturumAc(guncel, body.masaId, body.cihazId);
      }
      if (body.katilQrToken) {
        const r = masaKatilQrIleKatil(guncel, slug, body.masaId, body.cihazId!, body.katilQrToken);
        guncel = r.isletme;
        katilOk = r.ok;
      }
      return guncel;
    });
    if (!kayit) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });

    const kontrol = masaCihazKontrol(kayit.isletme, body.masaId, body.cihazId!);
    return NextResponse.json({
      ok: true,
      oturumKodu,
      token,
      katilOk: katilOk && kontrol.durum === "izinli",
      ...kontrol,
    });
  }

  if (body.islem === "katil-qr" && body.cihazId && body.katilQrToken) {
    let katilOk = false;
    const kayit = await isletmeAtomikGuncelle(slug, (i) => {
      const r = masaKatilQrIleKatil(i, slug, body.masaId, body.cihazId!, body.katilQrToken!);
      katilOk = r.ok;
      return r.isletme;
    });
    if (!kayit) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });
    const kontrol = masaCihazKontrol(kayit.isletme, body.masaId, body.cihazId!);
    return NextResponse.json({ ok: katilOk, ...kontrol });
  }

  if (body.islem === "siparis-talep" && body.cihazId) {
    const mevcut = await isletmeSlugIleGetir(slug);
    if (!mevcut) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });

    const g = masaGuvenlikAl(mevcut.isletme);
    if (!g.aktif) {
      return NextResponse.json({ ok: true, durum: "izinli", aktif: false });
    }

    const kontrolOncesi = masaCihazKontrol(mevcut.isletme, body.masaId, body.cihazId);
    if (kontrolOncesi.durum === "izinli") {
      return NextResponse.json({ ok: true, ...kontrolOncesi });
    }

    let konumOnay = false;
    if (
      g.guvenlikModu === "garson_onay_konum" &&
      isletmeKonumTanimli(g.konum) &&
      g.konum &&
      body.konum &&
      typeof body.konum.lat === "number" &&
      typeof body.konum.lng === "number"
    ) {
      konumOnay = konumYeterliMi(body.konum, g.konum);
    }

    const kayit = await isletmeAtomikGuncelle(slug, (i) => {
      let guncel = masaSiparisTalebiOlustur(i, body.masaId, body.cihazId!);
      if (konumOnay) {
        guncel = masaOturumAc(guncel, body.masaId, body.cihazId!);
      }
      return guncel;
    });
    if (!kayit) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });
    const masa = kayit.isletme.masalar.find((m) => m.id === body.masaId);
    if (!konumOnay) {
      canliYayinMasa(slug, kayit.isletme, body.masaId, {
        tur: "masa_talep",
        masaAd: masa?.ad,
        ts: Date.now(),
      });
    }
    const kontrol = masaCihazKontrol(kayit.isletme, body.masaId, body.cihazId!);
    return NextResponse.json({
      ok: true,
      konumOnay,
      ...kontrol,
    });
  }

  if (body.islem === "pin-katil" && body.cihazId && body.pin) {
    const pinKutu: { sonuc: PinSonuc } = { sonuc: { durum: "hatali_masa" } };
    const kayit = await isletmeAtomikGuncelle(slug, (i) => {
      const r = masaPinDene(i, body.masaId, body.cihazId!, body.pin!);
      pinKutu.sonuc = r.sonuc;
      return r.isletme;
    });
    if (!kayit) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });
    const pinSonuc = pinKutu.sonuc;
    if (pinSonuc.durum === "kilitli") {
      const masa = kayit.isletme.masalar.find((m) => m.id === body.masaId);
      canliYayinMasa(slug, kayit.isletme, body.masaId, {
        tur: "masa_talep",
        masaAd: masa?.ad,
        ts: Date.now(),
      });
    }
    const kontrol = masaCihazKontrol(kayit.isletme, body.masaId, body.cihazId!);
    return NextResponse.json({ ok: pinSonuc.durum === "tamam", sonuc: pinSonuc, ...kontrol });
  }

  if (body.islem === "garson-cagir-katil" && body.cihazId) {
    const kayit = await isletmeAtomikGuncelle(slug, (i) =>
      masaCihazKatilTalebi(i, body.masaId, body.cihazId!),
    );
    if (!kayit) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });
    const masa = kayit.isletme.masalar.find((m) => m.id === body.masaId);
    canliYayinMasa(slug, kayit.isletme, body.masaId, {
      tur: "masa_talep",
      masaAd: masa?.ad,
      ts: Date.now(),
    });
    return NextResponse.json({ ok: true, durum: "talep_bekle" });
  }

  if (!personelIslemler.has(body.islem)) {
    return NextResponse.json({ hata: "Geçersiz işlem" }, { status: 400 });
  }

  const yetki = await isletmePersonelKontrol(slug, ["yonetici", "garson"]);
  if (!yetki) return NextResponse.json({ hata: "Garson oturumu gerekli" }, { status: 401 });

  if (body.islem === "garson-ac") {
    await isletmeAtomikGuncelle(slug, (i) => masaOturumAc(i, body.masaId));
    return NextResponse.json({ ok: true });
  }
  if (body.islem === "garson-kapat") {
    await isletmeAtomikGuncelle(slug, (i) => masaOturumKapat(i, body.masaId));
    return NextResponse.json({ ok: true });
  }
  const garson = { id: yetki.user.id, ad: garsonKaynakFromUser(yetki.user).ad };

  if (body.islem === "talep-ustlen" && body.cihazId) {
    try {
      const kayit = await isletmeAtomikGuncelle(slug, (i) => {
        const r = masaTalepUstlen(i, body.masaId, body.cihazId!, garson);
        if (r.hata) throw new Error(r.hata);
        return r.isletme;
      });
      if (!kayit) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });
      return NextResponse.json({ ok: true });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Üstlenilemedi";
      return NextResponse.json({ hata: msg }, { status: 409 });
    }
  }
  if (body.islem === "garson-onay" && body.cihazId) {
    try {
      const kayit = await isletmeAtomikGuncelle(slug, (i) => {
        const ham = masaGuvenlikAl(i).masalar[body.masaId];
        const m = bekleyenTemizle(
          ham ?? { durum: "kapali", cihazlar: {}, bekleyenTalepler: [] },
        );
        const talep = m.bekleyenTalepler.find((t) => t.cihazId === body.cihazId);
        if (talep?.ustlenen && talep.ustlenen.garsonId !== garson.id) {
          throw new Error(`USTLENEN:${talep.ustlenen.garsonAd}`);
        }
        return masaGarsonCihazOnayla(i, body.masaId, body.cihazId!, garson);
      });
      if (!kayit) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });
      const g = masaGuvenlikAl(kayit.isletme);
      const pin = g.masalar[body.masaId]?.pin;
      return NextResponse.json({ ok: true, pin: pin ?? null });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (msg.startsWith("USTLENEN:")) {
        return NextResponse.json({ hata: `${msg.slice(9)} üstlendi` }, { status: 409 });
      }
      return NextResponse.json({ hata: "Onaylanamadı" }, { status: 409 });
    }
  }
  if (body.islem === "garson-red" && body.cihazId) {
    await isletmeAtomikGuncelle(slug, (i) => masaGarsonTalepReddet(i, body.masaId, body.cihazId!, garson));
    return NextResponse.json({ ok: true });
  }
  if (body.islem === "hesap-yeniden-ac") {
    await isletmeAtomikGuncelle(slug, (i) => masaHesapYenidenAc(i, body.masaId));
    return NextResponse.json({ ok: true });
  }
  if (body.islem === "yeni-cihaz-temizle" && body.cihazId) {
    await isletmeAtomikGuncelle(slug, (i) =>
      masaYeniCihazRozetiKaldir(i, body.masaId, body.cihazId!),
    );
    return NextResponse.json({ ok: true });
  }
  if (
    (body.islem === "masa-tasi" || body.islem === "masa-birlestir") &&
    body.hedefMasaId
  ) {
    try {
      const kayit = await isletmeAtomikGuncelle(slug, (i) => {
        const r =
          body.islem === "masa-birlestir"
            ? masaOturumBirlestir(i, body.masaId, body.hedefMasaId!)
            : masaOturumVeSiparisTasi(i, body.masaId, body.hedefMasaId!);
        if (r.hata) throw new Error(r.hata);
        return r.isletme;
      });
      if (!kayit) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });
      canliYayinMasa(slug, kayit.isletme, body.hedefMasaId, { tur: "siparis", ts: Date.now() });
      return NextResponse.json({ ok: true });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Taşınamadı";
      return NextResponse.json({ hata: msg }, { status: 400 });
    }
  }

  return NextResponse.json({ hata: "Geçersiz işlem" }, { status: 400 });
}