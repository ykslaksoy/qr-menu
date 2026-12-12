import type { Isletme, Siparis, SiparisKalemi, Urun } from "@/lib/store";
import { adisyonaKalemEkle, idUret } from "@/lib/store";

export const SADAKAT_VARSAYILAN_KAMPANYA = "varsayilan";

export type SadakatKampanya = {
  id: string;
  ad: string;
  aktif?: boolean;
  varsayilanHediyeUrunId: string;
  damgaSayisi: number;
  sayilanUrunIds?: string[];
};

export type SadakatAyarlari = {
  aktif: boolean;
  varsayilanHediyeUrunId: string;
  damgaSayisi: number;
  sayilanUrunIds?: string[];
  kampanyalar?: SadakatKampanya[];
  /** Günün hediyesi — yalnızca gununHediyeGun ile aynı İstanbul gününde geçerli */
  gununHediyeUrunIds?: string[];
  gununHediyeGun?: string;
};

export type SadakatUyeKampanyaDurum = {
  damga: number;
  bekleyenHediye: number;
};

export type SadakatUye = {
  /** Gösterim için ham veya biçimli */
  telefon: string;
  kvkkOnay: boolean;
  kayit: number;
  kampanyalar: Record<string, SadakatUyeKampanyaDurum>;
};

export function istanbulGun(tarih = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(tarih);
}

export function telefonNormalize(ham: string): string {
  let digits = ham.replace(/\D/g, "");
  if (digits.startsWith("90") && digits.length === 12) return digits;
  if (digits.length === 10 && digits.startsWith("5")) return `90${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `9${digits.slice(1)}`;
  return digits;
}

export function telefonGecerliMi(ham: string): boolean {
  const n = telefonNormalize(ham);
  return /^905\d{9}$/.test(n);
}

/** Okuma öncesi günlük hediye süresi dolmuşsa alanları temizler. */
export function sadakatGunBakim(isletme: Isletme): Isletme {
  if (!isletme.sadakat?.gununHediyeGun) return isletme;
  const gun = istanbulGun();
  if (isletme.sadakat.gununHediyeGun === gun) return isletme;
  return {
    ...isletme,
    sadakat: {
      ...isletme.sadakat,
      gununHediyeUrunIds: undefined,
      gununHediyeGun: undefined,
    },
  };
}

export function sadakatAl(isletme: Isletme): SadakatAyarlari | undefined {
  const i = sadakatGunBakim(isletme);
  return i.sadakat;
}

export function varsayilanSadakatAyarlari(): SadakatAyarlari {
  return {
    aktif: false,
    varsayilanHediyeUrunId: "",
    damgaSayisi: 10,
    sayilanUrunIds: [],
  };
}

export function gununHediyeleriAktif(isletme: Isletme): string[] {
  const s = sadakatAl(isletme);
  if (!s?.gununHediyeUrunIds?.length) return [];
  if (s.gununHediyeGun !== istanbulGun()) return [];
  return s.gununHediyeUrunIds.filter(Boolean);
}

function kampanyaHedefleri(s: SadakatAyarlari): { key: string; damgaSayisi: number; sayilanUrunIds?: string[] }[] {
  const liste: { key: string; damgaSayisi: number; sayilanUrunIds?: string[] }[] = [
    {
      key: SADAKAT_VARSAYILAN_KAMPANYA,
      damgaSayisi: Math.max(1, s.damgaSayisi || 10),
      sayilanUrunIds: s.sayilanUrunIds,
    },
  ];
  for (const k of s.kampanyalar ?? []) {
    if (k.aktif === false) continue;
    liste.push({
      key: k.id,
      damgaSayisi: Math.max(1, k.damgaSayisi || 10),
      sayilanUrunIds: k.sayilanUrunIds,
    });
  }
  return liste;
}

function kalemDamgaAdedi(kalem: SiparisKalemi, sayilanUrunIds?: string[]): number {
  if (kalem.ikram) return 0;
  if (kalem.urunId.startsWith("_")) return 0;
  if (sayilanUrunIds && sayilanUrunIds.length > 0 && !sayilanUrunIds.includes(kalem.urunId)) {
    return 0;
  }
  return Math.max(0, kalem.adet);
}

function damgaEkleKampanya(
  durum: SadakatUyeKampanyaDurum,
  eklenen: number,
  damgaSayisi: number,
): SadakatUyeKampanyaDurum {
  let damga = durum.damga + eklenen;
  let bekleyenHediye = durum.bekleyenHediye;
  while (damga >= damgaSayisi) {
    damga -= damgaSayisi;
    bekleyenHediye += 1;
  }
  return { damga, bekleyenHediye };
}

export function sadakatUyeAl(isletme: Isletme, telefonHam: string): SadakatUye | null {
  const anahtar = telefonNormalize(telefonHam);
  return isletme.sadakatUyeler?.[anahtar] ?? null;
}

export function sadakatUyeKaydet(
  isletme: Isletme,
  telefonHam: string,
  kvkkOnay: boolean,
): { isletme: Isletme; hata?: string } {
  if (!kvkkOnay) return { isletme, hata: "KVKK onayı gerekli" };
  if (!telefonGecerliMi(telefonHam)) return { isletme, hata: "Geçerli cep telefonu girin (5xx)" };
  const anahtar = telefonNormalize(telefonHam);
  const mevcut = isletme.sadakatUyeler?.[anahtar];
  const uye: SadakatUye = mevcut ?? {
    telefon: telefonHam.trim(),
    kvkkOnay: true,
    kayit: Date.now(),
    kampanyalar: {
      [SADAKAT_VARSAYILAN_KAMPANYA]: { damga: 0, bekleyenHediye: 0 },
    },
  };
  const guncel: SadakatUye = { ...uye, kvkkOnay: true, telefon: telefonHam.trim() || uye.telefon };
  return {
    isletme: {
      ...isletme,
      sadakatUyeler: { ...(isletme.sadakatUyeler ?? {}), [anahtar]: guncel },
    },
  };
}

/** Sipariş tam ödendiğinde damga ekler (yalnızca kayıtlı üye + aktif program). */
export function damgaEkle(
  isletme: Isletme,
  telefonHam: string | undefined,
  siparis: Siparis,
): Isletme {
  if (!telefonHam) return isletme;
  const s = sadakatAl(isletme);
  if (!s?.aktif) return isletme;
  const anahtar = telefonNormalize(telefonHam);
  const uye = isletme.sadakatUyeler?.[anahtar];
  if (!uye?.kvkkOnay) return isletme;

  const hedefler = kampanyaHedefleri(s);
  let kampanyalar = { ...uye.kampanyalar };

  for (const hedef of hedefler) {
    const eklenen = siparis.kalemler.reduce(
      (a, k) => a + kalemDamgaAdedi(k, hedef.sayilanUrunIds),
      0,
    );
    if (eklenen <= 0) continue;
    const onceki = kampanyalar[hedef.key] ?? { damga: 0, bekleyenHediye: 0 };
    kampanyalar = {
      ...kampanyalar,
      [hedef.key]: damgaEkleKampanya(onceki, eklenen, hedef.damgaSayisi),
    };
  }

  return {
    ...isletme,
    sadakatUyeler: {
      ...(isletme.sadakatUyeler ?? {}),
      [anahtar]: { ...uye, kampanyalar },
    },
  };
}

export function hediyeUrunIdKampanya(
  isletme: Isletme,
  kampanyaKey: string,
  secilenGununUrunId?: string,
): string | null {
  const s = sadakatAl(isletme);
  if (!s) return null;
  const gunun = gununHediyeleriAktif(isletme);
  if (gunun.length > 0) {
    if (secilenGununUrunId && gunun.includes(secilenGununUrunId)) return secilenGununUrunId;
    if (gunun.length === 1) return gunun[0]!;
    return secilenGununUrunId ?? null;
  }
  if (kampanyaKey !== SADAKAT_VARSAYILAN_KAMPANYA) {
    const k = s.kampanyalar?.find((x) => x.id === kampanyaKey);
    if (k?.varsayilanHediyeUrunId) return k.varsayilanHediyeUrunId;
  }
  return s.varsayilanHediyeUrunId || null;
}

export function hediyeKullan(
  isletme: Isletme,
  telefonHam: string,
  opts: {
    kampanyaKey?: string;
    urunId?: string;
    masaId: string;
    siparisId?: string;
  },
): { isletme: Isletme; hata?: string } {
  const s = sadakatAl(isletme);
  if (!s?.aktif) return { isletme, hata: "Sadakat programı kapalı" };
  const anahtar = telefonNormalize(telefonHam);
  const uye = isletme.sadakatUyeler?.[anahtar];
  if (!uye?.kvkkOnay) return { isletme, hata: "Üye bulunamadı" };

  const kampanyaKey = opts.kampanyaKey ?? SADAKAT_VARSAYILAN_KAMPANYA;
  const durum = uye.kampanyalar[kampanyaKey] ?? { damga: 0, bekleyenHediye: 0 };
  if (durum.bekleyenHediye < 1) return { isletme, hata: "Kullanılabilir hediye yok" };

  const hediyeUrunId =
    opts.urunId ?? hediyeUrunIdKampanya(isletme, kampanyaKey, opts.urunId);
  if (!hediyeUrunId) {
    const gunun = gununHediyeleriAktif(isletme);
    if (gunun.length > 1) return { isletme, hata: "Günün hediyesinden bir ürün seçin" };
    return { isletme, hata: "Hediye ürün seçin" };
  }

  const urun: Urun | undefined = isletme.urunler.find((u) => u.id === hediyeUrunId);
  const ad = urun ? `${urun.ad} (Sadakat hediyesi)` : "Sadakat hediyesi";

  const kalem: SiparisKalemi = {
    kalemId: idUret("kalem"),
    urunId: hediyeUrunId,
    ad,
    fiyat: urun?.fiyat ?? 0,
    adet: 1,
    ikram: true,
    kanal: "dokun",
    not: "Sadakat",
  };

  let sonraki = adisyonaKalemEkle(isletme, opts.masaId, [kalem], opts.siparisId);
  const yeniDurum = { ...durum, bekleyenHediye: durum.bekleyenHediye - 1 };
  sonraki = {
    ...sonraki,
    sadakatUyeler: {
      ...(sonraki.sadakatUyeler ?? {}),
      [anahtar]: {
        ...uye,
        kampanyalar: { ...uye.kampanyalar, [kampanyaKey]: yeniDurum },
      },
    },
  };
  return { isletme: sonraki };
}

export type SadakatMusteriOzet = {
  aktif: boolean;
  damgaSayisi: number;
  damga: number;
  bekleyenHediye: number;
  gununHediyeUrunIds: string[];
};

export function isletmeSiparisOdemeSadakat(
  isletme: Isletme,
  siparisId: string,
  telefon?: string,
): Isletme {
  if (!telefon) return isletme;
  const siparis = isletme.siparisler.find((s) => s.id === siparisId);
  if (!siparis || siparis.durum !== "odendi") return isletme;
  return damgaEkle(isletme, telefon, siparis);
}

/** Masada birden fazla adisyon online ödendiyse hepsine damga. */
export function isletmeMasaOdemeSadakat(
  isletme: Isletme,
  masaId: string,
  telefon: string | undefined,
  yeniOdendiIds: string[],
): Isletme {
  if (!telefon || yeniOdendiIds.length === 0) return isletme;
  let son = isletme;
  for (const id of yeniOdendiIds) {
    const siparis = son.siparisler.find((s) => s.id === id && s.masaId === masaId);
    if (siparis?.durum === "odendi") son = damgaEkle(son, telefon, siparis);
  }
  return son;
}

export function sadakatMusteriOzet(isletme: Isletme, telefonHam: string): SadakatMusteriOzet | null {
  const s = sadakatAl(isletme);
  if (!s) return null;
  const uye = sadakatUyeAl(isletme, telefonHam);
  const varsayilan = uye?.kampanyalar[SADAKAT_VARSAYILAN_KAMPANYA] ?? { damga: 0, bekleyenHediye: 0 };
  return {
    aktif: s.aktif,
    damgaSayisi: Math.max(1, s.damgaSayisi || 10),
    damga: varsayilan.damga,
    bekleyenHediye: varsayilan.bekleyenHediye,
    gununHediyeUrunIds: gununHediyeleriAktif(isletme),
  };
}