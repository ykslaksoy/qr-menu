import { idUret, type Isletme, type Masa } from "@/lib/store";

export const SALON_TUVAL_GENISLIK = 1000;
export const SALON_TUVAL_YUKSEKLIK = 720;

export type MasaSekil = "kare" | "dikdortgen" | "yuvarlak";
export type SalonSabitTur = "kapi" | "bar" | "tezgah";

export type SalonBolge = {
  id: string;
  ad: string;
  sira: number;
};

export type SalonSabitOge = {
  id: string;
  bolgeId: string;
  tur: SalonSabitTur;
  ad?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotasyon?: number;
};

export type MasaSalonYerlesim = {
  bolgeId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  sekil: MasaSekil;
  rotasyon?: number;
};

export type SalonPlaniAyar = {
  genislik: number;
  yukseklik: number;
  bolgeler: SalonBolge[];
  sabitOgeler: SalonSabitOge[];
  /** Kullanıcı düzenleyicide kaydettiyse */
  duzenlendi?: boolean;
};

export const VARSAYILAN_BOLGELER: SalonBolge[] = [
  { id: "ic-salon", ad: "İç salon", sira: 0 },
  { id: "bahce", ad: "Bahçe", sira: 1 },
  { id: "teras", ad: "Teras", sira: 2 },
];

export function varsayilanSalonPlani(): SalonPlaniAyar {
  return {
    genislik: SALON_TUVAL_GENISLIK,
    yukseklik: SALON_TUVAL_YUKSEKLIK,
    bolgeler: VARSAYILAN_BOLGELER.map((b) => ({ ...b })),
    sabitOgeler: [],
    duzenlendi: false,
  };
}

export function salonPlaniAl(isletme: Isletme): SalonPlaniAyar {
  return { ...varsayilanSalonPlani(), ...(isletme.salonPlani ?? {}) };
}

export function salonBolgelerSirali(plan: SalonPlaniAyar): SalonBolge[] {
  return plan.bolgeler.slice().sort((a, b) => a.sira - b.sira);
}

export function masaBolgeId(m: Masa, varsayilanBolge = "ic-salon"): string {
  return m.salon?.bolgeId ?? varsayilanBolge;
}

export function bolgeMasalar(isletme: Isletme, bolgeId: string): Masa[] {
  return isletme.masalar.filter((m) => masaBolgeId(m) === bolgeId);
}

/** Düzenlenmemiş masalar için otomatik ızgara yerleşimi (geçici, kayda yazılmaz). */
export function otomatikSalonYerlesim(
  masalar: Masa[],
  bolgeId: string,
  tuval = { w: SALON_TUVAL_GENISLIK, h: SALON_TUVAL_YUKSEKLIK },
): Masa[] {
  const pad = 48;
  const cols = Math.max(2, Math.ceil(Math.sqrt(masalar.length)));
  const cellW = 112;
  const cellH = 88;
  const gap = 20;
  return masalar.map((m, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    return {
      ...m,
      salon: {
        bolgeId,
        x: pad + col * (cellW + gap),
        y: pad + row * (cellH + gap),
        w: m.salon?.w ?? (m.ad.length > 8 ? 120 : 96),
        h: m.salon?.h ?? 80,
        sekil: m.salon?.sekil ?? "dikdortgen",
        rotasyon: m.salon?.rotasyon ?? 0,
      },
    };
  });
}

export function masalariSalonGosterim(
  isletme: Isletme,
  bolgeId: string,
): { masalar: Masa[]; otomatik: boolean } {
  const plan = salonPlaniAl(isletme);
  const bolgeMasalarListe = bolgeMasalar(isletme, bolgeId);
  const hepsiKonumlu =
    plan.duzenlendi &&
    bolgeMasalarListe.every((m) => m.salon && m.salon.bolgeId === bolgeId);
  if (hepsiKonumlu) {
    return { masalar: bolgeMasalarListe, otomatik: false };
  }
  return {
    masalar: otomatikSalonYerlesim(bolgeMasalarListe, bolgeId, {
      w: plan.genislik,
      h: plan.yukseklik,
    }),
    otomatik: true,
  };
}

export function bolgeSabitOgeler(plan: SalonPlaniAyar, bolgeId: string): SalonSabitOge[] {
  return plan.sabitOgeler.filter((s) => s.bolgeId === bolgeId);
}

export function rotasyonNorm(rot?: number): number {
  const r = rot ?? 0;
  return ((Math.round(r / 90) * 90) % 360 + 360) % 360;
}

export function salonDemoKadikoySeed(): {
  salonPlani: SalonPlaniAyar;
  masaSalon: Record<string, MasaSalonYerlesim>;
} {
  const salonPlani: SalonPlaniAyar = {
    genislik: SALON_TUVAL_GENISLIK,
    yukseklik: SALON_TUVAL_YUKSEKLIK,
    bolgeler: [
      { id: "ic-salon", ad: "İç salon", sira: 0 },
      { id: "bahce", ad: "Bahçe", sira: 1 },
    ],
    sabitOgeler: [
      { id: "bar-1", bolgeId: "ic-salon", tur: "bar", ad: "Bar", x: 40, y: 40, w: 200, h: 56 },
      { id: "kapi-1", bolgeId: "ic-salon", tur: "kapi", ad: "Giriş", x: 420, y: 620, w: 160, h: 40 },
    ],
    duzenlendi: true,
  };
  const masaSalon: Record<string, MasaSalonYerlesim> = {};
  const ic = [
    { key: "1", x: 320, y: 180, sekil: "yuvarlak" as MasaSekil, w: 88, h: 88 },
    { key: "2", x: 520, y: 180, sekil: "dikdortgen" as MasaSekil, w: 110, h: 80 },
    { key: "3", x: 320, y: 340, sekil: "kare" as MasaSekil, w: 86, h: 86 },
    { key: "4", x: 520, y: 340, sekil: "dikdortgen" as MasaSekil, w: 110, h: 80 },
  ];
  for (const p of ic) {
    masaSalon[p.key] = {
      bolgeId: "ic-salon",
      x: p.x,
      y: p.y,
      w: p.w,
      h: p.h,
      sekil: p.sekil,
      rotasyon: 0,
    };
  }
  return { salonPlani, masaSalon };
}

/** Demo seed: Masa 1–4 adlarına göre salon koordinatı uygular. */
export function demoKadikoySalonUygula(isletme: Isletme): Isletme {
  if (isletme.slug !== "demo") return isletme;
  const { salonPlani, masaSalon } = salonDemoKadikoySeed();
  const masalar = isletme.masalar.map((m) => {
    const no = /^Masa\s*(\d+)/i.exec(m.ad)?.[1];
    const yer = no ? masaSalon[no] : undefined;
    if (!yer) return m;
    return { ...m, salon: yer };
  });
  return { ...isletme, salonPlani, masalar };
}

/** Kayıt öncesi otomatik ızgara koordinatlarını masalara yazar. */
export function salonPlaniKaliciYap(
  isletme: Isletme,
  masalar: Masa[],
  plan: SalonPlaniAyar,
): { masalar: Masa[]; salonPlani: SalonPlaniAyar } {
  let sonMasalar = masalar;
  const birlesik = { ...isletme, masalar: sonMasalar, salonPlani: plan };
  for (const b of salonBolgelerSirali(plan)) {
    const { masalar: gorunum } = masalariSalonGosterim(birlesik, b.id);
    for (const g of gorunum) {
      if (!g.salon) continue;
      sonMasalar = sonMasalar.map((m) => (m.id === g.id ? { ...m, salon: g.salon } : m));
    }
    birlesik.masalar = sonMasalar;
  }
  return { masalar: sonMasalar, salonPlani: plan };
}

export function yeniSabitOge(bolgeId: string, tur: SalonSabitTur): SalonSabitOge {
  return {
    id: idUret("sabit"),
    bolgeId,
    tur,
    x: 120,
    y: 120,
    w: tur === "kapi" ? 140 : 180,
    h: tur === "kapi" ? 36 : 52,
    rotasyon: 0,
  };
}