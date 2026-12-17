import { NextResponse } from "next/server";
import {
  isletmeAtomikGuncelle,
  isletmePersonelKontrol,
  isletmeSlugIleGetir,
} from "@/lib/auth-server";
import { canliYayinMasa } from "@/lib/sorumlu-masa";
import { GARSON_DURUMLAR, MUTFAK_DURUMLAR, siparisApiModu } from "@/lib/mod";
import { siparisKabulEdilirMi } from "@/lib/plan-kilit";
import { dijitalAdisyonAktifMi, garsonHizliServisEkle, garsonHizliServisGeriAl } from "@/lib/dijital-adisyon";
import { garsonKaynakFromUser } from "@/lib/personel-gorunen-ad";
import { isletmeKampanyaSonrasi } from "@/lib/anlik-kampanya";
import { isletmeSiparisOdemeSadakat } from "@/lib/sadakat";
import {
  masaCagriRateLimit,
  masaCihazBagla,
  masaCihazKontrol,
  masaGuvenlikAl,
  masaHesapIste,
  masaIlkSiparisIsaretle,
  masaOturumKimligiAl,
  masaSiparisVerilebilirMi,
} from "@/lib/masa-oturum";
import {
  adisyonaKalemEkle,
  adisyonaSerbestKalemEkle,
  adisyonKalemGuncelle,
  adisyonKalemSil,
  adisyonKalemIkram,
  adisyonIndirimUygula,
  adisyonTasi,
  adisyonBirlestir,
  adisyonBol,
  kasaOde,
  masaAcikAdisyon,
  hesapTamamla,
  masaCagriOlustur,
  siparisGarsonUstlen,
  stokGeriEkle,
  urunSiparisEngelMesaji,
  type OdemeKanal,
  type SiparisKanal,
  type SiparisKalemi,
} from "@/lib/store";

type Params = { params: Promise<{ slug: string }> };

export async function POST(req: Request, { params }: Params) {
  const { slug } = await params;
  const mevcut = await isletmeSlugIleGetir(slug);
  if (!mevcut) {
    return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });
  }

  const body = (await req.json()) as {
    masaId: string;
    kalemler?: SiparisKalemi[];
    adisyonaEkle?: boolean;
    siparisId?: string;
    kanal?: SiparisKanal;
    serbestKalem?: {
      ad: string;
      fiyat: number;
      adet: number;
      not?: string;
      istasyon?: "bar" | "mutfak" | "tatli";
    };
    cagri?: "garson" | "hesap" | "su" | "pecete";
    cagriAlt?: string;
    cagriEtiket?: string;
    hesapOdeme?: OdemeKanal;
    cihazId?: string;
    hizliServis?: { urunId: string; adet?: number };
    hizliServisGeriAl?: boolean;
  };

  const personelIslem = Boolean(
    body.adisyonaEkle || body.serbestKalem || body.hizliServis || body.hizliServisGeriAl,
  );
  let mod = null;
  let personelYetki: Awaited<ReturnType<typeof isletmePersonelKontrol>> = null;

  if (personelIslem) {
    personelYetki = await isletmePersonelKontrol(slug, ["yonetici", "garson"]);
    if (!personelYetki) {
      return NextResponse.json({ hata: "Garson veya yönetici oturumu gerekli" }, { status: 401 });
    }
    mod = personelYetki.mod;
  }

  const kabul = siparisKabulEdilirMi(mevcut.isletme);
  if (!kabul.ok) {
    return NextResponse.json({ hata: kabul.hata }, { status: 403 });
  }

  if (body.hizliServisGeriAl) {
    if (!personelYetki) {
      return NextResponse.json({ hata: "Garson oturumu gerekli" }, { status: 401 });
    }
    if (!body.masaId) return NextResponse.json({ hata: "masaId gerekli" }, { status: 400 });
    try {
      const kayit = await isletmeAtomikGuncelle(slug, (isletme) => {
        const r = garsonHizliServisGeriAl(isletme, body.masaId);
        if (r.hata) throw new Error(r.hata);
        return r.isletme;
      });
      if (!kayit) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });
      const masa = kayit.isletme.masalar.find((m) => m.id === body.masaId);
      canliYayinMasa(slug, kayit.isletme, body.masaId, {
        tur: "siparis",
        masaAd: masa?.ad,
        durum: "iptal",
        ts: Date.now(),
      });
      return NextResponse.json({ ok: true, geriAlindi: true });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Geri alınamadı";
      return NextResponse.json({ hata: msg }, { status: 400 });
    }
  }

  if (body.hizliServis) {
    if (!personelYetki) {
      return NextResponse.json({ hata: "Garson oturumu gerekli" }, { status: 401 });
    }
    if (!body.masaId || !body.hizliServis.urunId) {
      return NextResponse.json({ hata: "masaId ve urunId gerekli" }, { status: 400 });
    }
    try {
      const kayit = await isletmeAtomikGuncelle(slug, (isletme) => {
        const oturumKimligi = masaOturumKimligiAl(isletme, body.masaId);
        const gKaynak = garsonKaynakFromUser(personelYetki!.user);
        const r = garsonHizliServisEkle(
          isletme,
          body.masaId,
          body.hizliServis!.urunId,
          body.hizliServis!.adet ?? 1,
          oturumKimligi,
          gKaynak,
        );
        if (r.hata) throw new Error(r.hata);
        const n = Math.max(1, body.hizliServis!.adet ?? 1);
        return isletmeKampanyaSonrasi(r.isletme, body.masaId, [
          { urunId: body.hizliServis!.urunId, ad: "", fiyat: 0, adet: n },
        ]);
      });
      if (!kayit) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });
      const masa = kayit.isletme.masalar.find((m) => m.id === body.masaId);
      canliYayinMasa(slug, kayit.isletme, body.masaId, {
        tur: "siparis",
        masaAd: masa?.ad,
        durum: "servis",
        ts: Date.now(),
      });
      return NextResponse.json({ ok: true, uyari: kabul.uyari });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Kaydedilemedi";
      return NextResponse.json({ hata: msg }, { status: 400 });
    }
  }

  if (body.cagri) {
    const cagriTur = body.cagri;
    if (
      !body.masaId ||
      !["garson", "hesap", "su", "pecete"].includes(cagriTur)
    ) {
      return NextResponse.json({ hata: "Geçersiz çağrı" }, { status: 400 });
    }
    if (body.cihazId && masaGuvenlikAl(mevcut.isletme).aktif) {
      if (!masaCagriRateLimit(mevcut.isletme, body.cihazId)) {
        return NextResponse.json(
          { hata: "Çok sık çağrı — lütfen kısa süre bekleyin.", kod: "CAGRI_LIMIT" },
          { status: 429 },
        );
      }
    }
  const cagriEtiketleri: Record<string, string> = {
    garson: "Garson çağrısı",
    hesap: "Hesap isteği",
    su: "Su isteği",
    pecete: "Peçete isteği",
  };
  const siparisTur = cagriTur === "hesap" ? "hesap" : "garson";
  const alt = body.cagriAlt ?? (cagriTur === "garson" || cagriTur === "hesap" ? cagriTur : cagriTur);
  const etiket = body.cagriEtiket ?? cagriEtiketleri[cagriTur] ?? "Garson çağrısı";
  const hesapKanal =
    body.hesapOdeme === "nakit" || body.hesapOdeme === "kart-masa" ? body.hesapOdeme : undefined;
    try {
      const kayit = await isletmeAtomikGuncelle(slug, (isletme) => {
        let g = masaCagriOlustur(isletme, body.masaId, siparisTur, {
          cagriAlt: alt,
          cagriEtiket: etiket,
          hesapOdemeTercih: siparisTur === "hesap" ? hesapKanal : undefined,
          kaynakCihazId: body.cihazId,
        });
        if (siparisTur === "hesap" && masaGuvenlikAl(g).aktif) {
          g = masaHesapIste(g, body.masaId);
        }
        return g;
      });
      if (!kayit) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });
      const masa = kayit.isletme.masalar.find((m) => m.id === body.masaId);
      const yeniCagri = kayit.isletme.siparisler
        .filter((s) => s.masaId === body.masaId && (s.tur === "garson" || s.tur === "hesap"))
        .sort((a, b) => b.olusturulma - a.olusturulma)[0];
      canliYayinMasa(slug, kayit.isletme, body.masaId, {
        tur: "cagri",
        masaAd: masa?.ad,
        siparisId: yeniCagri?.id,
        ts: Date.now(),
      });
      return NextResponse.json({ ok: true, tur: siparisTur, uyari: kabul.uyari });
    } catch {
      return NextResponse.json({ hata: "Çağrı kaydedilemedi — tekrar deneyin" }, { status: 409 });
    }
  }

  if (body.serbestKalem) {
    if (!siparisApiModu(mod, "serbestKalem")) {
      return NextResponse.json({ hata: "Serbest kalem yetkisi yok" }, { status: 403 });
    }
    if (!body.masaId || !body.serbestKalem.ad?.trim() || body.serbestKalem.fiyat < 0) {
      return NextResponse.json({ hata: "Geçersiz serbest kalem" }, { status: 400 });
    }
    try {
      const dijital = dijitalAdisyonAktifMi(mevcut.isletme);
      const gKaynak = personelYetki ? garsonKaynakFromUser(personelYetki.user) : undefined;
      const kayit = await isletmeAtomikGuncelle(slug, (isletme) =>
        adisyonaSerbestKalemEkle(
          isletme,
          body.masaId,
          body.serbestKalem!.ad,
          body.serbestKalem!.fiyat,
          body.serbestKalem!.adet || 1,
          dijital ? undefined : body.siparisId,
          {
            not: body.serbestKalem!.not,
            istasyon: body.serbestKalem!.istasyon,
            ayriTur: dijital,
            garsonKaynak: gKaynak,
          },
        ),
      );
      if (!kayit) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });
      const acik = masaAcikAdisyon(kayit.isletme, body.masaId);
      canliYayinMasa(slug, kayit.isletme, body.masaId, {
        tur: "siparis",
        masaAd: acik?.masaAd,
        siparisId: acik?.id,
        durum: acik?.durum,
        ts: Date.now(),
      });
      return NextResponse.json({ ok: true, siparisId: acik?.id, uyari: kabul.uyari });
    } catch {
      return NextResponse.json({ hata: "Sipariş kaydedilemedi — tekrar deneyin" }, { status: 409 });
    }
  }

  if (!body.masaId || !body.kalemler?.length) {
    return NextResponse.json({ hata: "Sipariş boş" }, { status: 400 });
  }

  if (masaGuvenlikAl(mevcut.isletme).aktif) {
    if (!body.cihazId) {
      return NextResponse.json({ hata: "Cihaz oturumu gerekli — sayfayı yenileyin.", kod: "CIHAZ_YOK" }, { status: 403 });
    }
  if (!masaSiparisVerilebilirMi(mevcut.isletme, body.masaId, body.cihazId)) {
    const kontrol = masaCihazKontrol(mevcut.isletme, body.masaId, body.cihazId);
    const mesaj =
      kontrol.durum === "pin_bekle"
        ? "Önce masa PIN'i ile katılın veya garson onayı bekleyin."
        : kontrol.durum === "hesap"
          ? "Hesap istendi — yeni sipariş verilemez."
          : kontrol.durum === "menu_only" || kontrol.durum === "siparis_bekle"
            ? "Sipariş için önce «Sipariş vermek istiyorum» ile garson onayı alın."
            : "mesaj" in kontrol && kontrol.mesaj
              ? kontrol.mesaj
              : "Sipariş için masa oturumu gerekli.";
    return NextResponse.json({ hata: mesaj, kod: "OTURUM", durum: kontrol.durum }, { status: 403 });
    }
  }

  for (const k of body.kalemler ?? []) {
    const u = mevcut.isletme.urunler.find((x) => x.id === k.urunId);
    const engel = urunSiparisEngelMesaji(u, k.adet);
    if (engel) return NextResponse.json({ hata: engel }, { status: 400 });
  }

  const varsayilanKanal: SiparisKanal = body.adisyonaEkle
    ? body.kanal ?? "dokun"
    : body.kanal ?? "qr";
  const kalemler = body.kalemler.map((k) => ({
    ...k,
    kanal: k.kanal ?? varsayilanKanal,
  }));

  try {
    const kayit = await isletmeAtomikGuncelle(slug, (isletme) => {
      for (const k of kalemler) {
        const u = isletme.urunler.find((x) => x.id === k.urunId);
        const engel = urunSiparisEngelMesaji(u, k.adet);
        if (engel) throw new Error(`STOK:${engel}`);
      }
      // QR + garson + ses → aynı açık adisyona birleşir
      let guncel = isletme;
      if (body.cihazId && masaGuvenlikAl(isletme).aktif) {
        guncel = masaCihazBagla(guncel, body.masaId, body.cihazId);
        guncel = masaIlkSiparisIsaretle(guncel, body.masaId, body.cihazId);
      }
      const dijital = dijitalAdisyonAktifMi(guncel);
      const oturumKimligi = masaOturumKimligiAl(guncel, body.masaId);
      const garsonKaynak = personelYetki
        ? garsonKaynakFromUser(personelYetki.user)
        : undefined;
      const eklenmis = adisyonaKalemEkle(
        guncel,
        body.masaId,
        kalemler,
        dijital ? undefined : body.siparisId,
        {
          kaynakCihazId: body.cihazId,
          masaOturumKimligi: oturumKimligi,
          ayriTur: dijital,
          garsonKaynak: garsonKaynak && body.adisyonaEkle ? garsonKaynak : undefined,
        },
      );
      return isletmeKampanyaSonrasi(eklenmis, body.masaId, kalemler);
    });
    if (!kayit) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });
    const acik = masaAcikAdisyon(kayit.isletme, body.masaId);
    canliYayinMasa(slug, kayit.isletme, body.masaId, {
      tur: "siparis",
      masaAd: acik?.masaAd,
      siparisId: acik?.id,
      durum: acik?.durum,
      ts: Date.now(),
    });
    return NextResponse.json({
      ok: true,
      siparisId: acik?.id ?? kayit.isletme.siparisler[0]?.id,
      uyari: kabul.uyari,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (msg.startsWith("STOK:")) {
      return NextResponse.json({ hata: msg.slice(5) }, { status: 400 });
    }
    return NextResponse.json({ hata: "Sipariş kaydedilemedi — tekrar deneyin" }, { status: 409 });
  }
}

export async function GET(_req: Request, { params }: Params) {
  const { slug } = await params;
  const yetki = await isletmePersonelKontrol(slug, ["yonetici", "garson", "mutfak"]);
  if (!yetki) {
    return NextResponse.json({ hata: "Personel oturumu gerekli" }, { status: 401 });
  }

  const aktif = yetki.efektif.isletme.siparisler.filter(
    (s) => !["iptal", "odendi"].includes(s.durum),
  );
  return NextResponse.json({ siparisler: aktif });
}

export async function PATCH(req: Request, { params }: Params) {
  const { slug } = await params;
  const yetki = await isletmePersonelKontrol(slug, ["yonetici", "garson", "mutfak"]);
  if (!yetki) {
    return NextResponse.json({ hata: "Personel oturumu gerekli" }, { status: 401 });
  }

  const { mod } = yetki;

  const garsonKimlik = garsonKaynakFromUser(yetki.user);

  const body = (await req.json()) as {
    siparisId: string;
    durum?: string;
    garsonUstlen?: boolean;
    kalemGuncelle?: { urunId: string; adet: number };
    kalemSil?: string;
    ikram?: { urunId: string; ikram: boolean };
    indirim?: { yuzde?: number; tl?: number };
    kasa?: { odemeler: { kanal: OdemeKanal; tutar: number }[]; bahsis?: number };
    sadakatTelefon?: string;
    tasi?: { masaId: string };
    birlestir?: { kaynakSiparisId: string };
    bol?: { kalemler: { urunId: string; adet: number }[]; masaId?: string };
    hesapTamamla?: boolean;
  };

  if (!body.siparisId) {
    return NextResponse.json({ hata: "Sipariş kimliği gerekli" }, { status: 400 });
  }

  try {
    const kayit = await isletmeAtomikGuncelle(slug, (isletme) => {
      const siparis = isletme.siparisler.find((s) => s.id === body.siparisId);
      if (!siparis) throw new Error("YOK");

      if (body.kalemGuncelle) {
        if (!siparisApiModu(mod, "kalemDuzenle")) throw new Error("YETKI_KALEM");
        const sonucGuncelle = adisyonKalemGuncelle(
          isletme,
          body.siparisId,
          body.kalemGuncelle.urunId,
          body.kalemGuncelle.adet,
        );
        if (sonucGuncelle.hata) throw new Error(`HATA:${sonucGuncelle.hata}`);
        return sonucGuncelle.isletme;
      }

      if (body.kalemSil) {
        if (!siparisApiModu(mod, "kalemDuzenle")) throw new Error("YETKI_KALEM");
        const sonucSil = adisyonKalemSil(isletme, body.siparisId, body.kalemSil);
        if (sonucSil.hata) throw new Error(`HATA:${sonucSil.hata}`);
        return sonucSil.isletme;
      }

      if (body.ikram) {
        if (!siparisApiModu(mod, "kalemDuzenle")) throw new Error("YETKI_KALEM");
        const sonuc = adisyonKalemIkram(
          isletme,
          body.siparisId,
          body.ikram.urunId,
          body.ikram.ikram,
        );
        if (sonuc.hata) throw new Error(`HATA:${sonuc.hata}`);
        return sonuc.isletme;
      }

      if (body.indirim) {
        if (!siparisApiModu(mod, "kalemDuzenle")) throw new Error("YETKI_KALEM");
        const sonuc = adisyonIndirimUygula(isletme, body.siparisId, body.indirim);
        if (sonuc.hata) throw new Error(`HATA:${sonuc.hata}`);
        return sonuc.isletme;
      }

      if (body.kasa) {
        if (!siparisApiModu(mod, "kalemDuzenle")) throw new Error("YETKI_KALEM");
        const sonuc = kasaOde(isletme, body.siparisId, body.kasa);
        if (sonuc.hata) throw new Error(`HATA:${sonuc.hata}`);
        return isletmeSiparisOdemeSadakat(sonuc.isletme, body.siparisId, body.sadakatTelefon);
      }

      if (body.tasi) {
        if (!siparisApiModu(mod, "kalemDuzenle")) throw new Error("YETKI_KALEM");
        const sonuc = adisyonTasi(isletme, body.siparisId, body.tasi.masaId);
        if (sonuc.hata) throw new Error(`HATA:${sonuc.hata}`);
        return sonuc.isletme;
      }

      if (body.birlestir) {
        if (!siparisApiModu(mod, "kalemDuzenle")) throw new Error("YETKI_KALEM");
        const sonuc = adisyonBirlestir(isletme, body.birlestir.kaynakSiparisId, body.siparisId);
        if (sonuc.hata) throw new Error(`HATA:${sonuc.hata}`);
        return sonuc.isletme;
      }

      if (body.bol) {
        if (!siparisApiModu(mod, "kalemDuzenle")) throw new Error("YETKI_KALEM");
        const sonuc = adisyonBol(isletme, body.siparisId, body.bol.kalemler, body.bol.masaId);
        if (sonuc.hata) throw new Error(`HATA:${sonuc.hata}`);
        return sonuc.isletme;
      }

      if (body.garsonUstlen) {
        const sonuc = siparisGarsonUstlen(isletme, body.siparisId, garsonKimlik);
        if (sonuc.hata) throw new Error(`HATA:${sonuc.hata}`);
        return sonuc.isletme;
      }

      if (body.hesapTamamla) {
        if (mod !== "garson" && mod !== "yonetici") throw new Error("YETKI_GARSON");
        const sonuc = hesapTamamla(isletme, body.siparisId, garsonKimlik);
        if (sonuc.hata) throw new Error(`HATA:${sonuc.hata}`);
        return sonuc.isletme;
      }

      if (!body.durum) throw new Error("PARAM");

      if (mod === "mutfak") {
        if (!MUTFAK_DURUMLAR.has(body.durum) && body.durum !== "yeni") {
          throw new Error("YETKI_MUTFAK");
        }
      } else if (mod === "garson") {
        if (!GARSON_DURUMLAR.has(body.durum) && body.durum !== "hazir") {
          throw new Error("YETKI_GARSON");
        }
      }

      if (
        siparis.garsonUstlenen &&
        siparis.garsonUstlenen.userId !== garsonKimlik.userId &&
        (siparis.tur === "garson" || siparis.tur === "hesap")
      ) {
        throw new Error(`HATA:${siparis.garsonUstlenen.ad} üstlendi`);
      }

      if (body.durum === "iptal" && siparis.stokDusuldu) {
        const geri = stokGeriEkle(isletme, siparis.kalemler);
        return {
          ...geri,
          siparisler: geri.siparisler.map((s) =>
            s.id === body.siparisId ? { ...s, durum: "iptal" as const, stokDusuldu: false } : s,
          ),
        };
      }

      const ustlen =
        (siparis.tur === "garson" || siparis.tur === "hesap") && !siparis.garsonUstlenen
          ? { userId: garsonKimlik.userId, ad: garsonKimlik.ad, iso: new Date().toISOString() }
          : siparis.garsonUstlenen;

      const garsonServis =
        body.durum === "servis" && (mod === "garson" || mod === "yonetici")
          ? { userId: garsonKimlik.userId, ad: garsonKimlik.ad }
          : siparis.garsonServis;

      return {
        ...isletme,
        siparisler: isletme.siparisler.map((s) =>
          s.id === body.siparisId
            ? {
                ...s,
                durum: body.durum as typeof s.durum,
                garsonUstlenen: ustlen,
                garsonServis: garsonServis ?? s.garsonServis,
              }
            : s,
        ),
      };
    });

    if (!kayit) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });
    if (body.durum === "hazir") {
      const s = kayit.isletme.siparisler.find((x) => x.id === body.siparisId);
      canliYayinMasa(slug, kayit.isletme, s?.masaId, {
        tur: "hazir",
        masaAd: s?.masaAd,
        siparisId: s?.id,
        ts: Date.now(),
      });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (msg === "YOK") return NextResponse.json({ hata: "Sipariş bulunamadı" }, { status: 404 });
    if (msg === "YETKI_KALEM") {
      return NextResponse.json({ hata: "Kalem düzenleme yetkisi yok" }, { status: 403 });
    }
    if (msg === "YETKI_MUTFAK") {
      return NextResponse.json({ hata: "Mutfak yalnızca al/hazır güncelleyebilir" }, { status: 403 });
    }
    if (msg === "YETKI_GARSON") {
      return NextResponse.json({ hata: "Geçersiz durum geçişi" }, { status: 403 });
    }
    if (msg === "PARAM") {
      return NextResponse.json({ hata: "Güncelleme parametresi gerekli" }, { status: 400 });
    }
    if (msg.startsWith("HATA:")) {
      return NextResponse.json({ hata: msg.slice(5) }, { status: 400 });
    }
    return NextResponse.json({ hata: "Sipariş kaydedilemedi — tekrar deneyin" }, { status: 409 });
  }
}
