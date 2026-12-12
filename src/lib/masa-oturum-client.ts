import type { Isletme } from "@/lib/store";

export const PIN_MAX_DENEME = 5;
export const PIN_KILIT_DK = 15;
export const VARSAYILAN_BEKLEYEN_DK = 5;
export const VARSAYILAN_HAREKETSIZLIK_SAAT = 2;
export const VARSAYILAN_ILK_SIPARIS_DK = 30;

export type GuvenlikModu = "garson_onay" | "garson_onay_konum";

export type AdisyonEtiketPreset = "qr_menu" | "adisyon" | "hesabim" | "siparislerim" | "ozel";

export const VARSAYILAN_ADISYON_ETIKET_PRESET: Exclude<AdisyonEtiketPreset, "ozel"> = "qr_menu";

export const ADISYON_ETIKET_ONAYLI: Record<Exclude<AdisyonEtiketPreset, "ozel">, string> = {
  qr_menu: "QR Menü",
  adisyon: "Adisyon",
  hesabim: "Hesabım",
  siparislerim: "Siparişlerim",
};

export function musteriAdisyonEtiketi(
  g: Pick<MasaGuvenlikAyarlari, "adisyonEtiketPreset" | "adisyonEtiketOzel">,
): string {
  const preset = g.adisyonEtiketPreset ?? VARSAYILAN_ADISYON_ETIKET_PRESET;
  if (preset === "ozel") {
    const metin = (g.adisyonEtiketOzel ?? "").trim();
    return metin.slice(0, 20) || ADISYON_ETIKET_ONAYLI[VARSAYILAN_ADISYON_ETIKET_PRESET];
  }
  return ADISYON_ETIKET_ONAYLI[preset];
}

export type MasaOturumDurum = "kapali" | "bekleyen_siparis" | "acik" | "hesap";

export type BekleyenTalepTur = "siparis_ac" | "cihaz_katil" | "pin_kilit";

export type GarsonUstlenme = {
  garsonId: string;
  garsonAd: string;
  iso: string;
};

export type BekleyenTalep = {
  cihazId: string;
  tur: BekleyenTalepTur;
  olusturulmaIso: string;
  sonKullanmaIso: string;
  /** Başka garsonların çift onaylamasını önlemek için */
  ustlenen?: GarsonUstlenme;
};

export type CihazOturumKayit = {
  oturumKodu: string;
  ilkTaramaIso: string;
  onaylandi: boolean;
  birincil: boolean;
  yeniCihaz?: boolean;
  ilkSiparisIso?: string;
  pinDeneme?: number;
  pinKilitIso?: string;
  gecersiz?: boolean;
};

export type MasaOturumKayit = {
  durum: MasaOturumDurum;
  oturumKimligi?: string;
  katilQrToken?: string;
  pin?: string;
  acilisIso?: string;
  sonAktiviteIso?: string;
  cihazlar: Record<string, CihazOturumKayit>;
  bekleyenTalepler: BekleyenTalep[];
};

export type TaramaLogKayit = {
  id: string;
  masaId: string;
  masaAd?: string;
  cihazId: string;
  oturumKodu: string;
  olay: "tarama" | "oturum_ac" | "oturum_kapat" | "pin_katil" | "qr_katil" | "gecersiz";
  zamanIso: string;
  not?: string;
};

export type KdsIstasyonAtama = "bar" | "mutfak" | "tatli";

export type MusteriCagriButonId = "su" | "pecete" | "garson" | "hesap" | "ek-malzeme";

export const VARSAYILAN_MUSTERI_CAGRI_BUTONLARI: MusteriCagriButonId[] = ["su", "pecete", "garson"];

export const VARSAYILAN_MASA_UZUN_BEKLEME_DK = 15;
export const VARSAYILAN_CAGRI_DAKIKA_LIMIT = 2;

export function musteriCagriButonlariAl(
  g: Pick<MasaGuvenlikAyarlari, "musteriCagriButonlari">,
): MusteriCagriButonId[] {
  const ham = g.musteriCagriButonlari;
  if (!ham?.length) return [...VARSAYILAN_MUSTERI_CAGRI_BUTONLARI];
  return ham;
}

export type MasaGuvenlikAyarlari = {
  aktif: boolean;
  guvenlikModu?: GuvenlikModu;
  konum?: { lat: number; lng: number; metre: number };
  bekleyenSuresiDk?: number;
  hareketsizlikSaat?: number;
  ilkSiparisDk?: number;
  masaEkraniAktif?: boolean;
  donenQrOnayAtla?: boolean;
  /** Varsayılan true — her gönderim ayrı sipariş turu (dijital adisyon) */
  dijitalAdisyon?: boolean;
  /** Müşteri alt çubuk / çekmece başlığı */
  adisyonEtiketPreset?: AdisyonEtiketPreset;
  adisyonEtiketOzel?: string;
  /** Garson hızlı servis kısayolları (ürün id, sıralı, en fazla 8) */
  hizliUrunIds?: string[];
  /** KDS: kategori → istasyon (panel) */
  kdsKategoriIstasyon?: Record<string, KdsIstasyonAtama>;
  /** Masa haritası: uzun bekleyen sipariş eşiği (dk) */
  masaUzunBeklemeDk?: number;
  /** Müşteri çağrısı — cihaz başına dakika limiti */
  cagriDakikaLimit?: number;
  /** Müşteri menüsü çağrı tuşları (sıralı) */
  musteriCagriButonlari?: MusteriCagriButonId[];
  masalar: Record<string, MasaOturumKayit>;
  taramaLog?: TaramaLogKayit[];
};

export type MasaCihazSonuc =
  | { durum: "izinli"; pinGoster?: string; birincilCihaz?: boolean }
  | { durum: "menu_only" }
  | { durum: "pin_bekle" }
  | { durum: "pin_kilitli"; bitisIso: string }
  | { durum: "talep_bekle" | "siparis_bekle"; mesaj: string }
  | { durum: "reddedildi"; mesaj: string }
  | { durum: "hesap"; mesaj?: string }
  | { durum: "suresi_doldu"; mesaj: string };

function pinUret() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function migrateMasalar(
  masalar: Record<string, unknown> | undefined,
): Record<string, MasaOturumKayit> {
  if (!masalar) return {};
  const sonuc: Record<string, MasaOturumKayit> = {};
  const simdiIso = () => new Date().toISOString();
  for (const [masaId, ham] of Object.entries(masalar)) {
    const m = ham as Record<string, unknown>;
    if (m.durum && m.cihazlar) {
      sonuc[masaId] = m as unknown as MasaOturumKayit;
      continue;
    }
    const legacy = m as { acik?: boolean; cihazId?: string | null; bekleyen?: string[] };
    if (!legacy.acik) continue;
    const cihazlar: Record<string, CihazOturumKayit> = {};
    if (legacy.cihazId) {
      cihazlar[legacy.cihazId] = {
        oturumKodu: legacy.cihazId,
        ilkTaramaIso: simdiIso(),
        onaylandi: true,
        birincil: true,
      };
    }
    sonuc[masaId] = {
      durum: "acik",
      pin: pinUret(),
      acilisIso: simdiIso(),
      sonAktiviteIso: simdiIso(),
      cihazlar,
      bekleyenTalepler: [],
    };
  }
  return sonuc;
}

export function masaGuvenlikAl(isletme: Isletme): MasaGuvenlikAyarlari {
  const raw = isletme.masaGuvenlik;
  if (!raw) {
    return { aktif: false, masalar: {} };
  }
  return {
    aktif: raw.aktif,
    guvenlikModu: raw.guvenlikModu ?? "garson_onay",
    konum: raw.konum,
    bekleyenSuresiDk: raw.bekleyenSuresiDk ?? VARSAYILAN_BEKLEYEN_DK,
    hareketsizlikSaat: raw.hareketsizlikSaat ?? VARSAYILAN_HAREKETSIZLIK_SAAT,
    ilkSiparisDk: raw.ilkSiparisDk ?? VARSAYILAN_ILK_SIPARIS_DK,
    masaEkraniAktif: raw.masaEkraniAktif ?? false,
    donenQrOnayAtla: raw.donenQrOnayAtla ?? false,
    dijitalAdisyon: raw.dijitalAdisyon !== false,
    adisyonEtiketPreset: raw.adisyonEtiketPreset ?? VARSAYILAN_ADISYON_ETIKET_PRESET,
    adisyonEtiketOzel: raw.adisyonEtiketOzel,
    hizliUrunIds: raw.hizliUrunIds,
    kdsKategoriIstasyon: raw.kdsKategoriIstasyon,
    masaUzunBeklemeDk: raw.masaUzunBeklemeDk ?? VARSAYILAN_MASA_UZUN_BEKLEME_DK,
    cagriDakikaLimit: raw.cagriDakikaLimit ?? VARSAYILAN_CAGRI_DAKIKA_LIMIT,
    musteriCagriButonlari: raw.musteriCagriButonlari,
    masalar: migrateMasalar(raw.masalar as Record<string, unknown>),
    taramaLog: raw.taramaLog ?? [],
  };
}

export function masaOturumKimligiAl(isletme: Isletme, masaId: string): string | undefined {
  return masaKayit(isletme, masaId).oturumKimligi;
}

function masaKayit(isletme: Isletme, masaId: string): MasaOturumKayit {
  const g = masaGuvenlikAl(isletme);
  const ham =
    g.masalar[masaId] ?? {
      durum: "kapali" as const,
      cihazlar: {},
      bekleyenTalepler: [],
    };
  if (
    (ham.durum === "acik" || ham.durum === "hesap") &&
    !ham.oturumKimligi &&
    ham.acilisIso
  ) {
    return { ...ham, oturumKimligi: `legacy-${ham.acilisIso}` };
  }
  return ham;
}

export function masaYeniCihazMi(isletme: Isletme, masaId: string, cihazId?: string | null) {
  if (!cihazId) return false;
  const c = masaKayit(isletme, masaId).cihazlar[cihazId];
  return Boolean(c?.yeniCihaz);
}