import {
  masaGuvenlikAl,
  type MasaOturumKayit,
  VARSAYILAN_MASA_UZUN_BEKLEME_DK,
} from "@/lib/masa-oturum-client";
import { adisyonKalan, masaAcikAdisyonlar, type Isletme, type Masa, type Siparis } from "@/lib/store";
import { cagriMi } from "@/lib/garson-istasyon";
export type MasaHaritaDurum =
  | "bos"
  | "oturum_acik"
  | "talep_bekliyor"
  | "aktif_siparis"
  | "hazir"
  | "hesap_istendi";

export type MasaHaritaSatir = {
  masa: Masa;
  durum: MasaHaritaDurum;
  uzunBekleme: boolean;
  enEski: number | null;
  kalan: number;
  adisyonSayisi: number;
  cagri: Siparis | null;
};

function bekleyenTemizleKayit(kayit: MasaOturumKayit, simdi = Date.now()): MasaOturumKayit {
  return {
    ...kayit,
    bekleyenTalepler: kayit.bekleyenTalepler.filter(
      (t) => new Date(t.sonKullanmaIso).getTime() > simdi,
    ),
  };
}

function masaKayitHam(isletme: Isletme, masaId: string): MasaOturumKayit {
  const g = masaGuvenlikAl(isletme);
  return bekleyenTemizleKayit(
    g.masalar[masaId] ?? {
      durum: "kapali",
      cihazlar: {},
      bekleyenTalepler: [],
    },
  );
}

function masaHaritaDurum(
  isletme: Isletme,
  masaId: string,
  adisyonlar: Siparis[],
  cagri: Siparis | null,
): MasaHaritaDurum {
  const g = masaGuvenlikAl(isletme);
  if (cagri?.tur === "hesap" || (g.aktif && masaKayitHam(isletme, masaId).durum === "hesap")) {
    return "hesap_istendi";
  }
  if (adisyonlar.some((s) => s.durum === "hazir")) return "hazir";
  if (adisyonlar.length > 0) return "aktif_siparis";
  if (g.aktif) {
    const m = masaKayitHam(isletme, masaId);
    if (m.bekleyenTalepler.length > 0 || m.durum === "bekleyen_siparis") return "talep_bekliyor";
    if (m.durum === "acik" || m.durum === "hesap") return "oturum_acik";
  }
  if (cagri) return "aktif_siparis";
  return "bos";
}

export function masaDurumHaritasi(isletme: Isletme, simdi = Date.now()): MasaHaritaSatir[] {
  const g = masaGuvenlikAl(isletme);
  const uzunDk = g.masaUzunBeklemeDk ?? VARSAYILAN_MASA_UZUN_BEKLEME_DK;
  const uzunMs = uzunDk * 60_000;
  const aktifCagrilar = isletme.siparisler.filter(
    (s) => !["iptal", "odendi"].includes(s.durum) && cagriMi(s),
  );

  return isletme.masalar
    .slice()
    .sort((a, b) => a.sira - b.sira)
    .map((masa) => {
      const adisyonlar = masaAcikAdisyonlar(isletme, masa.id);
      const cagri = aktifCagrilar.find((c) => c.masaId === masa.id) ?? null;
      const durum = masaHaritaDurum(isletme, masa.id, adisyonlar, cagri);
      const enEski =
        adisyonlar.length > 0
          ? Math.min(...adisyonlar.map((s) => s.olusturulma))
          : cagri?.olusturulma ?? null;
      const uzunBekleme =
        enEski != null &&
        simdi - enEski >= uzunMs &&
        (durum === "aktif_siparis" || durum === "hazir" || durum === "talep_bekliyor");
      const kalan = adisyonlar.reduce((a, s) => a + adisyonKalan(s), 0);
      return {
        masa,
        durum,
        uzunBekleme,
        enEski,
        kalan: Math.round(kalan * 100) / 100,
        adisyonSayisi: adisyonlar.length,
        cagri,
      };
    });
}

export function masaHaritaDurumEtiket(d: MasaHaritaDurum): string {
  const map: Record<MasaHaritaDurum, string> = {
    bos: "Boş",
    oturum_acik: "Oturum açık",
    talep_bekliyor: "Talep bekliyor",
    aktif_siparis: "Aktif sipariş",
    hazir: "Hazır",
    hesap_istendi: "Hesap istendi",
  };
  return map[d];
}

export function masaHaritaSinif(durum: MasaHaritaDurum, uzunBekleme: boolean): string {
  if (uzunBekleme) return "border-rose-500 bg-rose-50 shadow-sm";
  switch (durum) {
    case "hesap_istendi":
      return "border-violet-400 bg-violet-50";
    case "hazir":
      return "border-emerald-400 bg-emerald-50";
    case "aktif_siparis":
      return "border-brand/50 bg-brand/5";
    case "talep_bekliyor":
      return "border-amber-400 bg-amber-50";
    case "oturum_acik":
      return "border-sky-300 bg-sky-50";
    default:
      return "border-dashed border-line bg-card";
  }
}