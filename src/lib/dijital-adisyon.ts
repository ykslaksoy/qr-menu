import { masaGuvenlikAl } from "@/lib/masa-oturum-client";
import type { Isletme, Siparis, SiparisDurum, SiparisKalemi } from "@/lib/store";
import {
  adisyonToplam,
  idUret,
  kalemTutar,
  masaAcikAdisyonlar,
  siparisAktifMi,
  siparisTuruEkle,
  stokGeriEkle,
  urunSiparisEngelMesaji,
  urunTukendiMi,
  type SiparisKanal,
} from "@/lib/store";

/** Masa oturumu açıkken dijital adisyon (ayrı sipariş turları). */
export function dijitalAdisyonAktifMi(isletme: Isletme): boolean {
  const g = masaGuvenlikAl(isletme);
  if (!g.aktif) return false;
  return g.dijitalAdisyon !== false;
}

export type MusteriTurDurum = "hazirlaniyor" | "servis_edildi" | "iptal";

export function siparisMusteriDurum(durum: SiparisDurum): MusteriTurDurum {
  if (durum === "iptal") return "iptal";
  if (durum === "servis" || durum === "odendi") return "servis_edildi";
  return "hazirlaniyor";
}

export const MUSTERI_DURUM_ETIKET: Record<MusteriTurDurum, string> = {
  hazirlaniyor: "Hazırlanıyor",
  servis_edildi: "Servis edildi",
  iptal: "İptal",
};

export function masaSiparisTurleri(isletme: Isletme, masaId: string): Siparis[] {
  return masaAcikAdisyonlar(isletme, masaId);
}

export function siparisKaynakEtiket(siparis: Siparis): string {
  if (siparis.garsonServis?.ad) return `Servis · ${siparis.garsonServis.ad}`;
  if (siparis.garsonKaynak?.ad) return `Garson · ${siparis.garsonKaynak.ad}`;
  if (siparis.kaynakCihazId) {
    return `QR · …${siparis.kaynakCihazId.slice(-4)}`;
  }
  if (siparis.kalemler.some((k) => k.kanal === "qr")) return "QR";
  return "Garson";
}

export function kanalKaynak(kanal?: SiparisKanal): "garson" | "qr" {
  return kanal === "qr" ? "qr" : "garson";
}

export function masaDijitalAraToplam(isletme: Isletme, masaId: string): number {
  const turler = masaSiparisTurleri(isletme, masaId);
  return Math.round(turler.reduce((a, s) => a + adisyonToplam(s), 0) * 100) / 100;
}

export type UrunOzetSatir = {
  urunId: string;
  ad: string;
  adet: number;
  tutar: number;
};

export function urunBazindaOzet(turler: Siparis[]): UrunOzetSatir[] {
  const map = new Map<string, UrunOzetSatir>();
  for (const s of turler) {
    if (s.durum === "iptal") continue;
    for (const k of s.kalemler) {
      if (k.urunId.startsWith("_")) continue;
      const key = `${k.urunId}::${k.secenekOzet ?? ""}`;
      const mevcut = map.get(key);
      if (mevcut) {
        mevcut.adet += k.adet;
        mevcut.tutar += kalemTutar(k);
      } else {
        map.set(key, {
          urunId: k.urunId,
          ad: k.secenekOzet ? `${k.ad} (${k.secenekOzet})` : k.ad,
          adet: k.adet,
          tutar: kalemTutar(k),
        });
      }
    }
  }
  return [...map.values()].map((r) => ({
    ...r,
    tutar: Math.round(r.tutar * 100) / 100,
  }));
}

export function hesapBolCihaz(turler: Siparis[], cihazId: string): number {
  let toplam = 0;
  for (const s of turler) {
    if (s.durum === "iptal") continue;
    if (s.kaynakCihazId === cihazId) toplam += adisyonToplam(s);
  }
  return Math.round(toplam * 100) / 100;
}

export function hesapBolEsit(isletme: Isletme, masaId: string, kisi: number): number {
  const ara = masaDijitalAraToplam(isletme, masaId);
  const n = Math.max(1, Math.floor(kisi));
  return Math.round((ara / n) * 100) / 100;
}

export function kalemBul(
  isletme: Isletme,
  siparisId: string,
  kalemId: string,
): { siparis: Siparis; kalem: SiparisKalemi; index: number } | null {
  const siparis = isletme.siparisler.find((s) => s.id === siparisId);
  if (!siparis) return null;
  const index = siparis.kalemler.findIndex((k) => (k.kalemId ?? k.urunId) === kalemId);
  if (index < 0) return null;
  return { siparis, kalem: siparis.kalemler[index]!, index };
}

export function adisyonKalemItirazAc(
  isletme: Isletme,
  siparisId: string,
  kalemId: string,
  cihazId: string,
): { isletme: Isletme; hata?: string } {
  const bul = kalemBul(isletme, siparisId, kalemId);
  if (!bul) return { isletme, hata: "Kalem bulunamadı" };
  const iso = new Date().toISOString();
  const kalemler = bul.siparis.kalemler.map((k) =>
    (k.kalemId ?? k.urunId) === kalemId
      ? { ...k, itiraz: { cihazId, iso, acik: true } }
      : k,
  );
  return {
    isletme: {
      ...isletme,
      siparisler: isletme.siparisler.map((s) =>
        s.id === siparisId ? { ...s, kalemler } : s,
      ),
    },
  };
}

export function adisyonKalemItirazKapat(
  isletme: Isletme,
  siparisId: string,
  kalemId: string,
): { isletme: Isletme; hata?: string } {
  const bul = kalemBul(isletme, siparisId, kalemId);
  if (!bul?.kalem.itiraz) return { isletme, hata: "İtiraz yok" };
  const kalemler = bul.siparis.kalemler.map((k) =>
    (k.kalemId ?? k.urunId) === kalemId && k.itiraz
      ? { ...k, itiraz: { ...k.itiraz, acik: false } }
      : k,
  );
  return {
    isletme: {
      ...isletme,
      siparisler: isletme.siparisler.map((s) =>
        s.id === siparisId ? { ...s, kalemler } : s,
      ),
    },
  };
}

export function adisyonKalemItirazUstlen(
  isletme: Isletme,
  siparisId: string,
  kalemId: string,
  garson: { id: string; ad: string },
): { isletme: Isletme; hata?: string } {
  const bul = kalemBul(isletme, siparisId, kalemId);
  if (!bul?.kalem.itiraz?.acik) return { isletme, hata: "Açık itiraz yok" };
  const mevcut = bul.kalem.itiraz.ustlenen;
  if (mevcut && mevcut.garsonId !== garson.id) {
    return { isletme, hata: `${mevcut.garsonAd} üstlendi` };
  }
  if (mevcut?.garsonId === garson.id) return { isletme };
  const iso = new Date().toISOString();
  const kalemler = bul.siparis.kalemler.map((k) =>
    (k.kalemId ?? k.urunId) === kalemId && k.itiraz
      ? { ...k, itiraz: { ...k.itiraz, ustlenen: { garsonId: garson.id, garsonAd: garson.ad, iso } } }
      : k,
  );
  return {
    isletme: {
      ...isletme,
      siparisler: isletme.siparisler.map((s) =>
        s.id === siparisId ? { ...s, kalemler } : s,
      ),
    },
  };
}

export function masaAcikItirazlar(
  isletme: Isletme,
  masaId?: string,
): {
  siparisId: string;
  kalemId: string;
  ad: string;
  masaId: string;
  masaAd: string;
  ustlenenGarsonId: string | null;
  ustlenenGarsonAd: string | null;
}[] {
  const sonuc: {
    siparisId: string;
    kalemId: string;
    ad: string;
    masaId: string;
    masaAd: string;
    ustlenenGarsonId: string | null;
    ustlenenGarsonAd: string | null;
  }[] = [];
  for (const s of isletme.siparisler) {
    if (!siparisAktifMi(s)) continue;
    if (masaId && s.masaId !== masaId) continue;
    for (const k of s.kalemler) {
      if (k.itiraz?.acik) {
        sonuc.push({
          siparisId: s.id,
          kalemId: k.kalemId ?? k.urunId,
          ad: k.ad,
          masaId: s.masaId,
          masaAd: s.masaAd,
          ustlenenGarsonId: k.itiraz.ustlenen?.garsonId ?? null,
          ustlenenGarsonAd: k.itiraz.ustlenen?.garsonAd ?? null,
        });
      }
    }
  }
  return sonuc;
}

export function birTaneDahaKalem(
  isletme: Isletme,
  masaId: string,
  siparisId: string,
  kalemId: string,
  cihazId: string,
  masaOturumKimligi?: string,
): { isletme: Isletme; hata?: string } {
  const bul = kalemBul(isletme, siparisId, kalemId);
  if (!bul) return { isletme, hata: "Kalem bulunamadı" };
  if (bul.kalem.urunId.startsWith("_")) return { isletme, hata: "Bu kalem tekrarlanamaz" };
  const u = isletme.urunler.find((x) => x.id === bul.kalem.urunId);
  const engel = urunSiparisEngelMesaji(u, 1);
  if (engel) return { isletme, hata: engel };
  const yeniKalem: SiparisKalemi = {
    urunId: bul.kalem.urunId,
    ad: bul.kalem.ad,
    fiyat: bul.kalem.fiyat,
    adet: 1,
    secenekOzet: bul.kalem.secenekOzet,
    secenekIds: bul.kalem.secenekIds,
    kanal: "qr",
  };
  return {
    isletme: siparisTuruEkle(isletme, masaId, [yeniKalem], {
      kaynakCihazId: cihazId,
      masaOturumKimligi,
    }),
  };
}

export function formatTurZaman(ms: number): string {
  return new Intl.DateTimeFormat("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(ms);
}

export const HIZLI_SERVIS_GERI_AL_MS = 60_000;

const HIZLI_URUN_LIMIT = 8;

/** Panel seçimi yoksa çay / sık ürün tahmini. */
export function hizliUrunleriCoz(isletme: Isletme): { id: string; ad: string; fiyat: number }[] {
  const g = masaGuvenlikAl(isletme);
  const ids = g.hizliUrunIds?.filter(Boolean).slice(0, HIZLI_URUN_LIMIT);
  if (ids?.length) {
    return ids
      .map((id) => isletme.urunler.find((u) => u.id === id && u.aktif && !urunTukendiMi(u)))
      .filter(Boolean)
      .map((u) => ({ id: u!.id, ad: u!.ad, fiyat: u!.fiyat }));
  }
  const aktif = isletme.urunler.filter((u) => u.aktif && !urunTukendiMi(u));
  const cay = aktif.filter((u) => /çay/i.test(u.ad));
  const aday = (cay.length ? cay : aktif).slice(0, 4);
  return aday.map((u) => ({ id: u.id, ad: u.ad, fiyat: u.fiyat }));
}

export function garsonHizliServisEkle(
  isletme: Isletme,
  masaId: string,
  urunId: string,
  adet: number,
  masaOturumKimligi?: string,
  garsonKaynak?: { userId: string; ad: string },
): { isletme: Isletme; hata?: string; siparisId?: string } {
  const u = isletme.urunler.find((x) => x.id === urunId && x.aktif);
  const n = Math.max(1, Math.min(99, Math.floor(adet)));
  const engel = urunSiparisEngelMesaji(u, n);
  if (engel) return { isletme, hata: engel };
  if (!u) return { isletme, hata: "Ürün bulunamadı" };
  const kalem: SiparisKalemi = {
    urunId: u.id,
    ad: u.ad,
    fiyat: u.fiyat,
    adet: n,
    kanal: "dokun",
  };
  const sonraki = siparisTuruEkle(isletme, masaId, [kalem], {
    masaOturumKimligi,
    baslangicDurum: "servis",
    hizliServis: true,
    garsonKaynak,
  });
  const siparis = sonraki.siparisler[0];
  return { isletme: sonraki, siparisId: siparis?.id };
}

export function garsonHizliServisGeriAl(
  isletme: Isletme,
  masaId: string,
): { isletme: Isletme; hata?: string; ad?: string } {
  const simdi = Date.now();
  const aday = isletme.siparisler
    .filter(
      (s) =>
        s.masaId === masaId &&
        s.hizliServis &&
        siparisAktifMi(s) &&
        s.durum === "servis" &&
        simdi - s.olusturulma <= HIZLI_SERVIS_GERI_AL_MS,
    )
    .sort((a, b) => b.olusturulma - a.olusturulma)[0];
  if (!aday) return { isletme, hata: "Geri alınacak hızlı giriş yok (1 dk süre doldu)" };

  let g: Isletme = aday.stokDusuldu ? stokGeriEkle(isletme, aday.kalemler) : isletme;
  g = {
    ...g,
    siparisler: g.siparisler.map((s) =>
      s.id === aday.id ? { ...s, durum: "iptal" as const, stokDusuldu: false } : s,
    ),
  };
  const ad = aday.kalemler[0]?.ad ?? "Ürün";
  return { isletme: g, ad };
}

export function turOzetSatiri(tur: {
  kalemler: { adet: number; ad: string; secenekOzet?: string }[];
}): string | null {
  if (tur.kalemler.length !== 1) return null;
  const k = tur.kalemler[0]!;
  const ad = k.secenekOzet ? `${k.ad} (${k.secenekOzet})` : k.ad;
  return `${k.adet}× ${ad}`;
}