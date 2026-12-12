import "server-only";
import type { Isletme } from "@/lib/store";
import { cihazOturumKoduUret, katilQrTokenCoz, katilQrTokenUret } from "@/lib/masa-imza";

export * from "@/lib/masa-oturum-client";

import {
  PIN_MAX_DENEME,
  PIN_KILIT_DK,
  VARSAYILAN_BEKLEYEN_DK,
  VARSAYILAN_HAREKETSIZLIK_SAAT,
  VARSAYILAN_ILK_SIPARIS_DK,
  masaGuvenlikAl,
  type BekleyenTalep,
  type BekleyenTalepTur,
  type CihazOturumKayit,
  type MasaCihazSonuc,
  type MasaOturumKayit,
  type TaramaLogKayit,
} from "@/lib/masa-oturum-client";

function simdiIso() {
  return new Date().toISOString();
}

function pinUret() {
  return String(Math.floor(1000 + Math.random() * 9000));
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

function guncelleMasa(
  isletme: Isletme,
  masaId: string,
  kayit: MasaOturumKayit,
): Isletme {
  const g = masaGuvenlikAl(isletme);
  return {
    ...isletme,
    masaGuvenlik: { ...g, masalar: { ...g.masalar, [masaId]: kayit } },
  } as Isletme;
}

function logEkle(isletme: Isletme, kayit: Omit<TaramaLogKayit, "id" | "zamanIso">): Isletme {
  const g = masaGuvenlikAl(isletme);
  const log: TaramaLogKayit = {
    ...kayit,
    id: `tl-${Math.random().toString(36).slice(2, 10)}`,
    zamanIso: simdiIso(),
  };
  const taramaLog = [log, ...(g.taramaLog ?? [])].slice(0, 500);
  return {
    ...isletme,
    masaGuvenlik: { ...g, taramaLog },
  } as Isletme;
}

export function bekleyenSuresiMs(isletme: Isletme) {
  return (masaGuvenlikAl(isletme).bekleyenSuresiDk ?? VARSAYILAN_BEKELYEN_DK) * 60_000;
}

/** typo fix - VARSAYILAN_BEKELYEN_DK */
const VARSAYILAN_BEKELYEN_DK = VARSAYILAN_BEKLEYEN_DK;

export function bekleyenTemizle(kayit: MasaOturumKayit, simdi = Date.now()): MasaOturumKayit {
  const bekleyenTalepler = kayit.bekleyenTalepler.filter(
    (t) => new Date(t.sonKullanmaIso).getTime() > simdi,
  );
  return { ...kayit, bekleyenTalepler };
}

/** QR okutma — her zaman menü; cihaz oturum kodu üretir. */
export function masaTaramaKaydet(
  isletme: Isletme,
  masaId: string,
  cihazId: string,
  slug: string,
): { isletme: Isletme; oturumKodu: string; token: string } {
  const { kod, token } = cihazOturumKoduUret(slug, masaId, cihazId);
  let guncel = isletme;
  const m = bekleyenTemizle(masaKayit(guncel, masaId));
  if (!m.cihazlar[cihazId]) {
    m.cihazlar[cihazId] = {
      oturumKodu: kod,
      ilkTaramaIso: simdiIso(),
      onaylandi: false,
      birincil: false,
    };
  }
  guncel = guncelleMasa(guncel, masaId, m);
  const masaAd = isletme.masalar.find((x) => x.id === masaId)?.ad;
  guncel = logEkle(guncel, {
    masaId,
    masaAd,
    cihazId,
    oturumKodu: kod,
    olay: "tarama",
  });
  return { isletme: guncel, oturumKodu: kod, token };
}

export function masaSiparisTalebiOlustur(
  isletme: Isletme,
  masaId: string,
  cihazId: string,
): Isletme {
  const g = masaGuvenlikAl(isletme);
  if (!g.aktif) return isletme;

  let m = bekleyenTemizle(masaKayit(isletme, masaId));
  if (m.durum === "acik" || m.durum === "hesap") {
    const c = m.cihazlar[cihazId];
    if (c?.onaylandi) return isletme;
    if (m.durum === "acik") return isletme;
  }

  const suresi = bekleyenSuresiMs(isletme);
  const sonKullanma = new Date(Date.now() + suresi).toISOString();
  const mevcut = m.bekleyenTalepler.find((t) => t.cihazId === cihazId && t.tur === "siparis_ac");
  if (!mevcut) {
    m.bekleyenTalepler = [
      ...m.bekleyenTalepler.filter((t) => t.cihazId !== cihazId || t.tur !== "siparis_ac"),
      {
        cihazId,
        tur: "siparis_ac",
        olusturulmaIso: simdiIso(),
        sonKullanmaIso: sonKullanma,
      },
    ];
  }
  if (m.durum === "kapali") {
    m.durum = "bekleyen_siparis";
  }
  return guncelleMasa(isletme, masaId, m);
}

/** Garson: masayı doğrudan aç (QR aç butonu) veya sipariş talebini onayla. */
export function masaOturumAc(
  isletme: Isletme,
  masaId: string,
  birincilCihazId?: string,
): Isletme {
  const pin = pinUret();
  const oturumKimligi = crypto.randomUUID();
  const katilQrToken = katilQrTokenUret(isletme.slug, masaId, oturumKimligi);
  let m = bekleyenTemizle(masaKayit(isletme, masaId));
  const cihazlar: Record<string, CihazOturumKayit> = { ...m.cihazlar };

  if (birincilCihazId) {
    const mevcut = cihazlar[birincilCihazId];
    cihazlar[birincilCihazId] = {
      oturumKodu: mevcut?.oturumKodu ?? birincilCihazId,
      ilkTaramaIso: mevcut?.ilkTaramaIso ?? simdiIso(),
      onaylandi: true,
      birincil: true,
    };
  }

  m = {
    durum: "acik",
    oturumKimligi,
    katilQrToken,
    pin,
    acilisIso: simdiIso(),
    sonAktiviteIso: simdiIso(),
    cihazlar,
    bekleyenTalepler: m.bekleyenTalepler.filter((t) => t.cihazId !== birincilCihazId),
  };

  let guncel = guncelleMasa(isletme, masaId, m);
  guncel = logEkle(guncel, {
    masaId,
    masaAd: isletme.masalar.find((x) => x.id === masaId)?.ad,
    cihazId: birincilCihazId ?? "garson",
    oturumKodu: pin,
    olay: "oturum_ac",
    not: birincilCihazId ? "garson_onay" : "garson_qr_ac",
  });
  return guncel;
}

export function masaOturumKapat(isletme: Isletme, masaId: string): Isletme {
  const g = masaGuvenlikAl(isletme);
  const { [masaId]: _, ...rest } = g.masalar;
  let guncel = {
    ...isletme,
    masaGuvenlik: { ...g, masalar: rest },
  } as Isletme;
  guncel = logEkle(guncel, {
    masaId,
    masaAd: isletme.masalar.find((x) => x.id === masaId)?.ad,
    cihazId: "sistem",
    oturumKodu: "-",
    olay: "oturum_kapat",
    not: "bosalt",
  });
  return guncel;
}

export function masaHesapIste(isletme: Isletme, masaId: string): Isletme {
  const m = masaKayit(isletme, masaId);
  if (m.durum !== "acik") return isletme;
  return guncelleMasa(isletme, masaId, {
    ...m,
    durum: "hesap",
    sonAktiviteIso: simdiIso(),
  });
}

export function masaHesapYenidenAc(isletme: Isletme, masaId: string): Isletme {
  const m = masaKayit(isletme, masaId);
  if (m.durum !== "hesap") return isletme;
  return guncelleMasa(isletme, masaId, {
    ...m,
    durum: "acik",
    sonAktiviteIso: simdiIso(),
  });
}

export type PinSonuc =
  | { durum: "tamam" }
  | { durum: "yanlis"; kalan: number }
  | { durum: "kilitli"; bitisIso: string }
  | { durum: "hatali_masa" };

export function masaKatilUrl(
  slug: string,
  masaGosterim: string,
  katilToken: string,
  origin?: string,
) {
  const taban = origin ?? (typeof window !== "undefined" ? window.location.origin : "");
  const q = new URLSearchParams({ masa: masaGosterim, katil: katilToken });
  return `${taban}/m/${slug}?${q.toString()}`;
}

export function masaKatilQrUret(isletme: Isletme, slug: string, masaId: string, origin?: string) {
  const m = masaKayit(isletme, masaId);
  if (!m.oturumKimligi || (m.durum !== "acik" && m.durum !== "hesap")) return null;
  const token =
    m.katilQrToken ?? katilQrTokenUret(slug, masaId, m.oturumKimligi);
  const masa = isletme.masalar.find((x) => x.id === masaId);
  const masaGosterim = masa?.ad ?? masaId;
  return {
    token,
    katilUrl: masaKatilUrl(slug, masaGosterim, token, origin),
    pinYedek: m.pin ?? null,
  };
}

export function masaKatilQrGecerliMi(
  isletme: Isletme,
  slug: string,
  masaId: string,
  katilToken: string,
) {
  const coz = katilQrTokenCoz(katilToken);
  if (!coz || coz.slug !== slug || coz.masaId !== masaId) return false;
  const m = bekleyenTemizle(masaKayit(isletme, masaId));
  if (m.durum !== "acik" && m.durum !== "hesap") return false;
  if (!m.oturumKimligi || m.oturumKimligi !== coz.oturumKimligi) return false;
  return true;
}

function masaCihazKatilOnayla(
  isletme: Isletme,
  masaId: string,
  cihazId: string,
  logOlay: "pin_katil" | "qr_katil",
): Isletme {
  let m = bekleyenTemizle(masaKayit(isletme, masaId));
  const mevcut = m.cihazlar[cihazId];
  m.cihazlar[cihazId] = {
    oturumKodu: mevcut?.oturumKodu ?? cihazId,
    ilkTaramaIso: mevcut?.ilkTaramaIso ?? simdiIso(),
    onaylandi: true,
    birincil: false,
    yeniCihaz: true,
    pinDeneme: 0,
    pinKilitIso: undefined,
  };
  m.bekleyenTalepler = m.bekleyenTalepler.filter((t) => t.cihazId !== cihazId);
  m.sonAktiviteIso = simdiIso();
  let guncel = guncelleMasa(isletme, masaId, m);
  guncel = logEkle(guncel, {
    masaId,
    cihazId,
    oturumKodu: mevcut?.oturumKodu ?? cihazId,
    olay: logOlay,
  });
  return guncel;
}

/** İkinci cihaz — katıl QR ile doğrudan katılım. */
export function masaKatilQrIleKatil(
  isletme: Isletme,
  slug: string,
  masaId: string,
  cihazId: string,
  katilToken: string,
): { isletme: Isletme; ok: boolean } {
  if (!masaKatilQrGecerliMi(isletme, slug, masaId, katilToken)) {
    return { isletme, ok: false };
  }
  return {
    isletme: masaCihazKatilOnayla(isletme, masaId, cihazId, "qr_katil"),
    ok: true,
  };
}

/** İkinci cihaz — PIN ile masaya katıl (yedek). */
export function masaPinDene(
  isletme: Isletme,
  masaId: string,
  cihazId: string,
  pin: string,
): { isletme: Isletme; sonuc: PinSonuc } {
  const g = masaGuvenlikAl(isletme);
  let m = bekleyenTemizle(masaKayit(isletme, masaId));
  if (m.durum !== "acik" && m.durum !== "hesap") {
    return { isletme, sonuc: { durum: "hatali_masa" } };
  }
  if (!m.pin || m.pin !== pin.trim()) {
    const c = m.cihazlar[cihazId] ?? {
      oturumKodu: cihazId,
      ilkTaramaIso: simdiIso(),
      onaylandi: false,
      birincil: false,
    };
    const deneme = (c.pinDeneme ?? 0) + 1;
    if (deneme >= PIN_MAX_DENEME) {
      const bitis = new Date(Date.now() + PIN_KILIT_DK * 60_000).toISOString();
      m.cihazlar[cihazId] = { ...c, pinDeneme: deneme, pinKilitIso: bitis };
      const suresi = bekleyenSuresiMs(isletme);
      m.bekleyenTalepler = [
        ...m.bekleyenTalepler.filter((t) => !(t.cihazId === cihazId && t.tur === "pin_kilit")),
        {
          cihazId,
          tur: "pin_kilit",
          olusturulmaIso: simdiIso(),
          sonKullanmaIso: new Date(Date.now() + suresi).toISOString(),
        },
      ];
      const guncel = guncelleMasa(isletme, masaId, m);
      return { isletme: guncel, sonuc: { durum: "kilitli", bitisIso: bitis } };
    }
    m.cihazlar[cihazId] = { ...c, pinDeneme: deneme };
    return {
      isletme: guncelleMasa(isletme, masaId, m),
      sonuc: { durum: "yanlis", kalan: PIN_MAX_DENEME - deneme },
    };
  }

  const guncel = masaCihazKatilOnayla(isletme, masaId, cihazId, "pin_katil");
  return { isletme: guncel, sonuc: { durum: "tamam" } };
}

function talepBul(m: MasaOturumKayit, cihazId: string) {
  return m.bekleyenTalepler.find((t) => t.cihazId === cihazId);
}

export function masaTalepUstlen(
  isletme: Isletme,
  masaId: string,
  cihazId: string,
  garson: { id: string; ad: string },
): { isletme: Isletme; hata?: string } {
  let m = bekleyenTemizle(masaKayit(isletme, masaId));
  const talep = talepBul(m, cihazId);
  if (!talep) return { isletme, hata: "Talep bulunamadı" };
  if (talep.ustlenen && talep.ustlenen.garsonId !== garson.id) {
    return { isletme, hata: `${talep.ustlenen.garsonAd} üstlendi` };
  }
  if (talep.ustlenen?.garsonId === garson.id) {
    return { isletme };
  }
  const ustlenen = { garsonId: garson.id, garsonAd: garson.ad, iso: simdiIso() };
  m.bekleyenTalepler = m.bekleyenTalepler.map((t) =>
    t.cihazId === cihazId ? { ...t, ustlenen } : t,
  );
  return { isletme: guncelleMasa(isletme, masaId, m) };
}

export function masaGarsonCihazOnayla(
  isletme: Isletme,
  masaId: string,
  cihazId: string,
  garson?: { id: string; ad: string },
): Isletme {
  let m = bekleyenTemizle(masaKayit(isletme, masaId));
  const talep = talepBul(m, cihazId);
  if (talep?.ustlenen && garson && talep.ustlenen.garsonId !== garson.id) {
    return isletme;
  }
  if (garson && talep && !talep.ustlenen) {
    talep.ustlenen = { garsonId: garson.id, garsonAd: garson.ad, iso: simdiIso() };
  }
  if (m.durum === "kapali" || m.durum === "bekleyen_siparis") {
    return masaOturumAc(isletme, masaId, cihazId);
  }
  const c = m.cihazlar[cihazId] ?? {
    oturumKodu: cihazId,
    ilkTaramaIso: simdiIso(),
    onaylandi: false,
    birincil: false,
  };
  m.cihazlar[cihazId] = {
    ...c,
    onaylandi: true,
    birincil: false,
    yeniCihaz: true,
    pinKilitIso: undefined,
    pinDeneme: 0,
  };
  m.bekleyenTalepler = m.bekleyenTalepler.filter((t) => t.cihazId !== cihazId);
  m.sonAktiviteIso = simdiIso();
  return guncelleMasa(isletme, masaId, m);
}

export function masaGarsonTalepReddet(
  isletme: Isletme,
  masaId: string,
  cihazId: string,
  garson?: { id: string; ad: string },
): Isletme {
  let m = bekleyenTemizle(masaKayit(isletme, masaId));
  const talep = talepBul(m, cihazId);
  if (talep?.ustlenen && garson && talep.ustlenen.garsonId !== garson.id) {
    return isletme;
  }
  m.bekleyenTalepler = m.bekleyenTalepler.filter((t) => t.cihazId !== cihazId);
  if (m.durum === "bekleyen_siparis" && m.bekleyenTalepler.length === 0) {
    const bekleyenSiparis = Object.values(m.cihazlar).some((c) => c.onaylandi);
    if (!bekleyenSiparis) m.durum = "kapali";
  }
  return guncelleMasa(isletme, masaId, m);
}

export function masaYeniCihazRozetiKaldir(
  isletme: Isletme,
  masaId: string,
  cihazId: string,
): Isletme {
  const m = masaKayit(isletme, masaId);
  const c = m.cihazlar[cihazId];
  if (!c?.yeniCihaz) return isletme;
  m.cihazlar[cihazId] = { ...c, yeniCihaz: false };
  return guncelleMasa(isletme, masaId, m);
}

export function masaIlkSiparisIsaretle(isletme: Isletme, masaId: string, cihazId: string): Isletme {
  const m = masaKayit(isletme, masaId);
  const c = m.cihazlar[cihazId];
  if (!c || c.ilkSiparisIso) return isletme;
  m.cihazlar[cihazId] = { ...c, ilkSiparisIso: simdiIso() };
  m.sonAktiviteIso = simdiIso();
  return guncelleMasa(isletme, masaId, m);
}

function pinKilitliMi(c: CihazOturumKayit) {
  if (!c.pinKilitIso) return false;
  return new Date(c.pinKilitIso).getTime() > Date.now();
}

function ilkSiparisSuresiDolduMu(isletme: Isletme, c: CihazOturumKayit) {
  if (c.ilkSiparisIso || c.onaylandi) return false;
  const dk = masaGuvenlikAl(isletme).ilkSiparisDk ?? VARSAYILAN_ILK_SIPARIS_DK;
  const limit = new Date(c.ilkTaramaIso).getTime() + dk * 60_000;
  return Date.now() > limit;
}

/** Müşteri sipariş / oturum durumu. */
export function masaCihazKontrol(
  isletme: Isletme,
  masaId: string,
  cihazId: string,
): MasaCihazSonuc {
  const g = masaGuvenlikAl(isletme);
  if (!g.aktif) return { durum: "izinli" };

  let m = bekleyenTemizle(masaKayit(isletme, masaId));
  const c = m.cihazlar[cihazId];

  if (c && ilkSiparisSuresiDolduMu(isletme, c) && !c.onaylandi) {
    return {
      durum: "suresi_doldu",
      mesaj: "Oturum süresi doldu — QR kodu tekrar okutun.",
    };
  }
  if (c && c.gecersiz) {
    return { durum: "suresi_doldu", mesaj: "Oturum geçersiz — QR kodu tekrar okutun." };
  }

  if (m.durum === "kapali") {
    const talep = m.bekleyenTalepler.find((t) => t.cihazId === cihazId && t.tur === "siparis_ac");
    if (talep) {
      return {
        durum: "siparis_bekle",
        mesaj: "Garson onayı bekleniyor…",
      };
    }
    return { durum: "menu_only" };
  }

  if (m.durum === "bekleyen_siparis") {
    const talep = m.bekleyenTalepler.find((t) => t.cihazId === cihazId);
    if (talep) {
      return { durum: "siparis_bekle", mesaj: "Garson onayı bekleniyor…" };
    }
    return { durum: "menu_only" };
  }

  if (m.durum === "hesap") {
    if (c?.onaylandi) return { durum: "hesap", mesaj: "Hesap istendi — yeni sipariş verilemez." };
    if (c && pinKilitliMi(c)) {
      return { durum: "pin_kilitli", bitisIso: c.pinKilitIso! };
    }
    return { durum: "pin_bekle" };
  }

  if (m.durum === "acik") {
    if (c?.onaylandi) {
      if (c.birincil && m.pin) {
        return { durum: "izinli", pinGoster: m.pin, birincilCihaz: true };
      }
      return { durum: "izinli" };
    }
    if (c && pinKilitliMi(c)) {
      return { durum: "pin_kilitli", bitisIso: c.pinKilitIso! };
    }
    const katilTalep = m.bekleyenTalepler.find(
      (t) => t.cihazId === cihazId && (t.tur === "cihaz_katil" || t.tur === "pin_kilit"),
    );
    if (katilTalep) {
      return { durum: "talep_bekle", mesaj: "Garson onayı bekleniyor…" };
    }
    return { durum: "pin_bekle" };
  }

  return { durum: "reddedildi", mesaj: "Masa oturumu kapalı." };
}

export function masaSiparisVerilebilirMi(
  isletme: Isletme,
  masaId: string,
  cihazId: string,
): boolean {
  const k = masaCihazKontrol(isletme, masaId, cihazId);
  if (k.durum === "izinli") {
    const m = masaKayit(isletme, masaId);
    return m.durum === "acik";
  }
  return false;
}

export function masaCihazKatilTalebi(isletme: Isletme, masaId: string, cihazId: string): Isletme {
  const g = masaGuvenlikAl(isletme);
  let m = bekleyenTemizle(masaKayit(isletme, masaId));
  const suresi = bekleyenSuresiMs(isletme);
  m.bekleyenTalepler = [
    ...m.bekleyenTalepler.filter((t) => t.cihazId !== cihazId),
    {
      cihazId,
      tur: "cihaz_katil",
      olusturulmaIso: simdiIso(),
      sonKullanmaIso: new Date(Date.now() + suresi).toISOString(),
    },
  ];
  return guncelleMasa(isletme, masaId, m);
}

/** Eski API uyumluluğu */
export function masaGarsonAc(isletme: Isletme, masaId: string): Isletme {
  return masaOturumAc(isletme, masaId);
}

export function masaGarsonKapat(isletme: Isletme, masaId: string): Isletme {
  return masaOturumKapat(isletme, masaId);
}

export function masaCihazBagla(isletme: Isletme, masaId: string, cihazId: string): Isletme {
  if (!masaSiparisVerilebilirMi(isletme, masaId, cihazId)) return isletme;
  return masaIlkSiparisIsaretle(isletme, masaId, cihazId);
}

export function masaCihazOnayla(isletme: Isletme, masaId: string, cihazId: string): Isletme {
  return masaGarsonCihazOnayla(isletme, masaId, cihazId);
}

/** Süresi dolan cihazlar, hareketsiz masalar — oturum bakımı. */
export function masaOturumBakim(isletme: Isletme): Isletme {
  const g = masaGuvenlikAl(isletme);
  if (!g.aktif) return isletme;

  let guncel = isletme;
  const hareketsizMs = (g.hareketsizlikSaat ?? VARSAYILAN_HAREKETSIZLIK_SAAT) * 3_600_000;
  const ilkSiparisMs = (g.ilkSiparisDk ?? VARSAYILAN_ILK_SIPARIS_DK) * 60_000;
  const now = Date.now();

  for (const masa of isletme.masalar) {
    const masaId = masa.id;
    let m = bekleyenTemizle(g.masalar[masaId] ?? masaKayit(isletme, masaId));
    let degisti = false;

    for (const [cid, c] of Object.entries(m.cihazlar)) {
      if (c.onaylandi || c.gecersiz) continue;
      const scan = new Date(c.ilkTaramaIso).getTime();
      if (now - scan > ilkSiparisMs) {
        m.cihazlar[cid] = { ...c, gecersiz: true };
        degisti = true;
        guncel = logEkle(guncel, {
          masaId,
          masaAd: masa.ad,
          cihazId: cid,
          oturumKodu: c.oturumKodu,
          olay: "gecersiz",
          not: "ilk_siparis_suresi",
        });
      }
    }

    if (m.durum === "acik" || m.durum === "hesap") {
      const son = m.sonAktiviteIso ? new Date(m.sonAktiviteIso).getTime() : 0;
      if (son > 0 && now - son > hareketsizMs) {
        guncel = masaOturumKapat(guncel, masaId);
        continue;
      }
    }

    if (degisti) {
      guncel = guncelleMasa(guncel, masaId, m);
    }
  }
  return guncel;
}

/** Müşteri çağrısı — cihaz başına dakika limiti. */
export function masaCagriRateLimit(
  isletme: Isletme,
  cihazId: string,
  simdi = Date.now(),
): boolean {
  const limit = masaGuvenlikAl(isletme).cagriDakikaLimit ?? 2;
  const bas = simdi - 60_000;
  const sayi = isletme.siparisler.filter(
    (s) =>
      (s.tur === "garson" || s.tur === "hesap") &&
      s.kaynakCihazId === cihazId &&
      s.olusturulma >= bas &&
      !["iptal", "odendi"].includes(s.durum),
  ).length;
  return sayi < limit;
}

const AKTIF_SIPARIS_DURUMLARI = new Set(["yeni", "mutfak", "hazir", "servis"]);

function aktifSiparisTasi(
  isletme: Isletme,
  kaynakMasaId: string,
  hedefMasaId: string,
  hedefAd: string,
): Isletme {
  return {
    ...isletme,
    siparisler: isletme.siparisler.map((s) => {
      if (s.masaId !== kaynakMasaId || ["iptal", "odendi"].includes(s.durum)) return s;
      const cagri = s.tur === "garson" || s.tur === "hesap";
      const siparis = !s.tur || s.tur === "siparis";
      if (!cagri && !siparis) return s;
      if (siparis && !AKTIF_SIPARIS_DURUMLARI.has(s.durum)) return s;
      return { ...s, masaId: hedefMasaId, masaAd: hedefAd };
    }),
  };
}

/** Masa oturumu + tüm aktif siparişleri kaynak → hedef taşır. */
export function masaOturumVeSiparisTasi(
  isletme: Isletme,
  kaynakMasaId: string,
  hedefMasaId: string,
): { isletme: Isletme; hata?: string } {
  if (kaynakMasaId === hedefMasaId) return { isletme };
  const hedefMasa = isletme.masalar.find((m) => m.id === hedefMasaId);
  if (!hedefMasa) return { isletme, hata: "Hedef masa bulunamadı" };

  let g = aktifSiparisTasi(isletme, kaynakMasaId, hedefMasaId, hedefMasa.ad);
  const guv = masaGuvenlikAl(g);
  if (!guv.aktif) return { isletme: g };

  const kaynak = bekleyenTemizle(masaKayit(g, kaynakMasaId));
  if (kaynak.durum === "kapali" && kaynak.bekleyenTalepler.length === 0) {
    return { isletme: g };
  }

  const hedef = bekleyenTemizle(masaKayit(g, hedefMasaId));
  if (hedef.durum === "kapali" || hedef.durum === "bekleyen_siparis") {
    g = guncelleMasa(g, hedefMasaId, { ...kaynak });
  } else {
    const birlesik: MasaOturumKayit = {
      ...hedef,
      cihazlar: { ...hedef.cihazlar, ...kaynak.cihazlar },
      bekleyenTalepler: [...hedef.bekleyenTalepler, ...kaynak.bekleyenTalepler],
      sonAktiviteIso: simdiIso(),
    };
    g = guncelleMasa(g, hedefMasaId, birlesik);
  }
  g = masaOturumKapat(g, kaynakMasaId);
  return { isletme: g };
}

/** İki masanın oturumunu ve aktif siparişlerini hedef masada birleştirir (kaynak boşalır). */
export function masaOturumBirlestir(
  isletme: Isletme,
  kaynakMasaId: string,
  hedefMasaId: string,
): { isletme: Isletme; hata?: string } {
  if (kaynakMasaId === hedefMasaId) return { isletme, hata: "Aynı masa" };
  const hedefMasa = isletme.masalar.find((m) => m.id === hedefMasaId);
  if (!hedefMasa) return { isletme, hata: "Hedef masa bulunamadı" };

  const tasi = masaOturumVeSiparisTasi(isletme, kaynakMasaId, hedefMasaId);
  return tasi;
}

export function garsonBekleyenTalepler(isletme: Isletme) {
  const g = masaGuvenlikAl(isletme);
  const liste: {
    masaId: string;
    masaAd: string;
    cihazId: string;
    tur: BekleyenTalepTur;
    mesaj: string;
    sonKullanmaIso: string;
    ustlenenGarsonId: string | null;
    ustlenenGarsonAd: string | null;
  }[] = [];
  for (const masa of isletme.masalar) {
    const m = bekleyenTemizle(g.masalar[masa.id] ?? masaKayit(isletme, masa.id));
    for (const t of m.bekleyenTalepler) {
      const mesaj =
        t.tur === "siparis_ac"
          ? `${masa.ad} sipariş açmak istiyor`
          : t.tur === "pin_kilit"
            ? `${masa.ad} — PIN kilidi (garson)`
            : `${masa.ad} — cihaz katılımı`;
      liste.push({
        masaId: masa.id,
        masaAd: masa.ad,
        cihazId: t.cihazId,
        tur: t.tur,
        mesaj,
        sonKullanmaIso: t.sonKullanmaIso,
        ustlenenGarsonId: t.ustlenen?.garsonId ?? null,
        ustlenenGarsonAd: t.ustlenen?.garsonAd ?? null,
      });
    }
  }
  return liste;
}