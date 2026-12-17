import { NextResponse } from "next/server";
import { isletmeAtomikGuncelle, isletmePersonelKontrol, isletmeSlugIleGetir } from "@/lib/auth-server";
import { canliYayinMasa } from "@/lib/sorumlu-masa";
import {
  adisyonKalemItirazAc,
  adisyonKalemItirazKapat,
  adisyonKalemItirazUstlen,
  birTaneDahaKalem,
  dijitalAdisyonAktifMi,
  formatTurZaman,
  hesapBolCihaz,
  hesapBolEsit,
  masaDijitalAraToplam,
  masaSiparisTurleri,
  MUSTERI_DURUM_ETIKET,
  siparisKaynakEtiket,
  siparisMusteriDurum,
  turOzetSatiri,
  urunBazindaOzet,
} from "@/lib/dijital-adisyon";
import {
  masaCihazKontrol,
  masaGuvenlikAl,
  masaOturumKimligiAl,
  masaSiparisVerilebilirMi,
} from "@/lib/masa-oturum";
import { masaOdemeSaglayici } from "@/lib/odeme";
import { garsonKaynakFromUser } from "@/lib/personel-gorunen-ad";
import { isletmeKampanyaSonrasi } from "@/lib/anlik-kampanya";
import { adisyonKalan, adisyonToplam, kalemTutar } from "@/lib/store";

type Params = { params: Promise<{ slug: string }> };

function turleriJson(isletme: import("@/lib/store").Isletme, masaId: string, cihazId?: string) {
  const turler = masaSiparisTurleri(isletme, masaId);
  let biriken = 0;
  const turJson = turler.map((s) => {
    const turToplam = adisyonToplam(s);
    biriken = Math.round((biriken + turToplam) * 100) / 100;
    const musteriDurum = siparisMusteriDurum(s.durum);
    const kalemlerHam = s.kalemler.filter((k) => !k.urunId.startsWith("_"));
    const ozetSatir = turOzetSatiri({
      kalemler: kalemlerHam.map((k) => ({
        adet: k.adet,
        ad: k.ad,
        secenekOzet: k.secenekOzet,
      })),
    });
    return {
      siparisId: s.id,
      zaman: s.olusturulma,
      zamanMetin: formatTurZaman(s.olusturulma),
      ozetSatir,
      kaynak: siparisKaynakEtiket(s),
      kaynakCihazId: s.kaynakCihazId ?? null,
      durum: s.durum,
      musteriDurum,
      durumMetin: MUSTERI_DURUM_ETIKET[musteriDurum],
      turToplam,
      birikenToplam: biriken,
      kalemler: s.kalemler
        .filter((k) => !k.urunId.startsWith("_"))
        .map((k) => ({
          kalemId: k.kalemId ?? k.urunId,
          urunId: k.urunId,
          ad: k.ad,
          adet: k.adet,
          birimFiyat: k.fiyat,
          tutar: kalemTutar(k),
          secenekOzet: k.secenekOzet,
          itirazAcik: Boolean(k.itiraz?.acik),
          ikram: Boolean(k.ikram),
        })),
    };
  });

  const araToplam = masaDijitalAraToplam(isletme, masaId);
  const kalanToplam = turler.reduce((a, s) => a + adisyonKalan(s), 0);

  return {
    turler: turJson,
    araToplam,
    kalanToplam: Math.round(kalanToplam * 100) / 100,
    ozet: urunBazindaOzet(turler),
    bol: {
      cihazPayi: cihazId ? hesapBolCihaz(turler, cihazId) : null,
      esitKisi2: hesapBolEsit(isletme, masaId, 2),
      esitKisi3: hesapBolEsit(isletme, masaId, 3),
      esitKisi4: hesapBolEsit(isletme, masaId, 4),
    },
    saglayici: masaOdemeSaglayici(),
    simulasyon: !process.env.IYZICO_API_KEY && !process.env.PAYTR_MERCHANT_ID,
  };
}

export async function GET(req: Request, { params }: Params) {
  const { slug } = await params;
  const mevcut = await isletmeSlugIleGetir(slug);
  if (!mevcut) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });

  const url = new URL(req.url);
  const masaId = url.searchParams.get("masaId");
  const cihazId = url.searchParams.get("cihazId") ?? undefined;
  const garson = url.searchParams.get("garson") === "1";

  if (!masaId) return NextResponse.json({ hata: "masaId gerekli" }, { status: 400 });

  if (garson) {
    const yetki = await isletmePersonelKontrol(slug, ["yonetici", "garson"]);
    if (!yetki) return NextResponse.json({ hata: "Garson oturumu gerekli" }, { status: 401 });
    const masa = yetki.efektif.isletme.masalar.find((m) => m.id === masaId);
    if (!masa) return NextResponse.json({ hata: "Masa bulunamadı" }, { status: 404 });
    return NextResponse.json({
      masaId,
      masaAd: masa.ad,
      ...turleriJson(yetki.efektif.isletme, masaId, cihazId),
    });
  }

  if (masaGuvenlikAl(mevcut.isletme).aktif) {
    if (!cihazId) {
      return NextResponse.json({ hata: "cihazId gerekli", kod: "CIHAZ_YOK" }, { status: 403 });
    }
    const kontrol = masaCihazKontrol(mevcut.isletme, masaId, cihazId);
    const goruntuleyebilir =
      kontrol.durum === "izinli" ||
      kontrol.durum === "hesap" ||
      masaSiparisVerilebilirMi(mevcut.isletme, masaId, cihazId);
    if (!goruntuleyebilir) {
      return NextResponse.json(
        { hata: "mesaj" in kontrol ? kontrol.mesaj : "Masa oturumu gerekli", kod: kontrol.durum },
        { status: 403 },
      );
    }
  }

  const masa = mevcut.isletme.masalar.find((m) => m.id === masaId);
  if (!masa) return NextResponse.json({ hata: "Masa bulunamadı" }, { status: 404 });

  const dijital = dijitalAdisyonAktifMi(mevcut.isletme);
  if (!dijital) {
    const aciklar = masaSiparisTurleri(mevcut.isletme, masaId);
    if (aciklar.length === 0) {
      return NextResponse.json({ masaId, masaAd: masa.ad, bos: true, turler: [], araToplam: 0 });
    }
  }

  return NextResponse.json({
    masaId,
    masaAd: masa.ad,
    bos: masaSiparisTurleri(mevcut.isletme, masaId).length === 0,
    ...turleriJson(mevcut.isletme, masaId, cihazId),
  });
}

export async function POST(req: Request, { params }: Params) {
  const { slug } = await params;
  const mevcut = await isletmeSlugIleGetir(slug);
  if (!mevcut) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });

  const body = (await req.json()) as {
    islem?: "bir-tane-daha" | "itiraz";
    masaId?: string;
    cihazId?: string;
    siparisId?: string;
    kalemId?: string;
  };

  if (!body.masaId || !body.islem) {
    return NextResponse.json({ hata: "masaId ve islem gerekli" }, { status: 400 });
  }

  if (masaGuvenlikAl(mevcut.isletme).aktif) {
    if (!body.cihazId) {
      return NextResponse.json({ hata: "cihazId gerekli" }, { status: 403 });
    }
    if (!masaSiparisVerilebilirMi(mevcut.isletme, body.masaId, body.cihazId) && body.islem === "bir-tane-daha") {
      const kontrol = masaCihazKontrol(mevcut.isletme, body.masaId, body.cihazId);
      return NextResponse.json(
        { hata: "mesaj" in kontrol ? kontrol.mesaj : "Sipariş verilemiyor", kod: kontrol.durum },
        { status: 403 },
      );
    }
  }

  if (body.islem === "bir-tane-daha") {
    if (!body.siparisId || !body.kalemId || !body.cihazId) {
      return NextResponse.json({ hata: "siparisId, kalemId, cihazId gerekli" }, { status: 400 });
    }
    try {
      const oturumKimligi = masaOturumKimligiAl(mevcut.isletme, body.masaId);
      const kayit = await isletmeAtomikGuncelle(slug, (i) => {
        const r = birTaneDahaKalem(
          i,
          body.masaId!,
          body.siparisId!,
          body.kalemId!,
          body.cihazId!,
          oturumKimligi,
        );
        if (r.hata) throw new Error(r.hata);
        const bul = r.isletme.siparisler.find((s) => s.id === body.siparisId);
        const kalem = bul?.kalemler.find((k) => (k.kalemId ?? k.urunId) === body.kalemId);
        const son = isletmeKampanyaSonrasi(
          r.isletme,
          body.masaId!,
          kalem ? [{ ...kalem, adet: 1 }] : [{ urunId: body.kalemId!, ad: "", fiyat: 0, adet: 1 }],
        );
        return son;
      });
      if (!kayit) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });
      const masa = kayit.isletme.masalar.find((m) => m.id === body.masaId);
      const son = kayit.isletme.siparisler.find(
        (s) => s.masaId === body.masaId && s.durum === "yeni",
      );
      canliYayinMasa(slug, kayit.isletme, body.masaId, {
        tur: "siparis",
        masaAd: masa?.ad,
        siparisId: son?.id,
        durum: "yeni",
        ts: Date.now(),
      });
      return NextResponse.json({ ok: true, ...turleriJson(kayit.isletme, body.masaId, body.cihazId) });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Hata";
      return NextResponse.json({ hata: msg }, { status: 400 });
    }
  }

  if (body.islem === "itiraz") {
    if (!body.siparisId || !body.kalemId || !body.cihazId) {
      return NextResponse.json({ hata: "siparisId, kalemId, cihazId gerekli" }, { status: 400 });
    }
    try {
      const kayit = await isletmeAtomikGuncelle(slug, (i) => {
        const r = adisyonKalemItirazAc(i, body.siparisId!, body.kalemId!, body.cihazId!);
        if (r.hata) throw new Error(r.hata);
        return r.isletme;
      });
      if (!kayit) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });
      const masa = kayit.isletme.masalar.find((m) => m.id === body.masaId);
      canliYayinMasa(slug, kayit.isletme, body.masaId, {
        tur: "adisyon_itiraz",
        masaAd: masa?.ad,
        ts: Date.now(),
      });
      return NextResponse.json({ ok: true });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Hata";
      return NextResponse.json({ hata: msg }, { status: 400 });
    }
  }

  return NextResponse.json({ hata: "Geçersiz işlem" }, { status: 400 });
}

export async function PATCH(req: Request, { params }: Params) {
  const { slug } = await params;
  const yetki = await isletmePersonelKontrol(slug, ["yonetici", "garson"]);
  if (!yetki) return NextResponse.json({ hata: "Garson oturumu gerekli" }, { status: 401 });

  const garson = {
    id: yetki.user.id,
    ad: garsonKaynakFromUser(yetki.user).ad,
  };

  const body = (await req.json()) as {
    siparisId?: string;
    kalemId?: string;
    itirazKapat?: boolean;
    itirazUstlen?: boolean;
  };

  if (!body.siparisId || !body.kalemId) {
    return NextResponse.json({ hata: "siparisId ve kalemId gerekli" }, { status: 400 });
  }

  if (body.itirazUstlen) {
    try {
      const kayit = await isletmeAtomikGuncelle(slug, (i) => {
        const r = adisyonKalemItirazUstlen(i, body.siparisId!, body.kalemId!, garson);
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

  if (!body.itirazKapat) {
    return NextResponse.json({ hata: "itirazKapat veya itirazUstlen gerekli" }, { status: 400 });
  }

  const kayit = await isletmeAtomikGuncelle(slug, (i) => {
    const r = adisyonKalemItirazKapat(i, body.siparisId!, body.kalemId!);
    if (r.hata) throw new Error(r.hata);
    return r.isletme;
  });
  if (!kayit) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });
  return NextResponse.json({ ok: true });
}