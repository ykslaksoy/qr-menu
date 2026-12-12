import { masaGuvenlikAl } from "@/lib/masa-oturum-client";
import type { Isletme, Siparis, SiparisDurum, SiparisKalemi } from "@/lib/store";
import {
  adisyonToplam,
  idUret,
  kalemTutar,
  masaAcikAdisyonlar,
  siparisAktifMi,
  siparisTuruEkle,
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

export function masaAcikItirazlar(
  isletme: Isletme,
  masaId?: string,
): { siparisId: string; kalemId: string; ad: string; masaId: string; masaAd: string }[] {
  const sonuc: {
    siparisId: string;
    kalemId: string;
    ad: string;
    masaId: string;
    masaAd: string;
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
  if (u?.stokTakibi && u.kalanAdet < 1) {
    return { isletme, hata: `${u.ad} için stok yok` };
  }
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