import { idUret, masaAcikAdisyonlar, type Isletme, type Masa } from "@/lib/store";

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
  /** Tüm masaların plan üzerindeki şekli (işletme düzeyi) */
  masaSekli?: MasaSekil;
  /** Kullanıcı düzenleyicide kaydettiyse */
  duzenlendi?: boolean;
};

export const MASA_SEKIL_ETIKET: Record<MasaSekil, string> = {
  yuvarlak: "Yuvarlak",
  kare: "Kare",
  dikdortgen: "Dikdörtgen (yatay)",
};

export function salonMasaSekli(plan: SalonPlaniAyar): MasaSekil {
  return plan.masaSekli ?? "dikdortgen";
}

/** Şekle göre masa boyutu — dikdörtgen yatay (genişlik > yükseklik). */
export function masaSekilBoyut(sekil: MasaSekil): { w: number; h: number } {
  if (sekil === "yuvarlak") return { w: 88, h: 88 };
  if (sekil === "kare") return { w: 96, h: 96 };
  return { w: 110, h: 80 };
}

export function masaSalonSekilUygula(salon: MasaSalonYerlesim, sekil: MasaSekil): MasaSalonYerlesim {
  const { w, h } = masaSekilBoyut(sekil);
  return { ...salon, sekil, w, h };
}

export function masalaraSalonSekilUygula(masalar: Masa[], sekil: MasaSekil): Masa[] {
  return masalar.map((m) => (m.salon ? { ...m, salon: masaSalonSekilUygula(m.salon, sekil) } : m));
}

export function masalariPlanSekliyle(masalar: Masa[], plan: SalonPlaniAyar): Masa[] {
  const sekil = salonMasaSekli(plan);
  return masalaraSalonSekilUygula(masalar, sekil);
}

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
  masaSekli: MasaSekil = "dikdortgen",
): Masa[] {
  const pad = 48;
  const cols = Math.max(2, Math.ceil(Math.sqrt(masalar.length)));
  const { w: cellW, h: cellH } = masaSekilBoyut(masaSekli);
  const gap = 20;
  return masalar.map((m, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const salon: MasaSalonYerlesim = {
      bolgeId,
      x: pad + col * (cellW + gap),
      y: pad + row * (cellH + gap),
      w: cellW,
      h: cellH,
      sekil: masaSekli,
      rotasyon: m.salon?.rotasyon ?? 0,
    };
    return { ...m, salon };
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
  const sekil = salonMasaSekli(plan);
  if (hepsiKonumlu) {
    return { masalar: masalariPlanSekliyle(bolgeMasalarListe, plan), otomatik: false };
  }
  return {
    masalar: masalariPlanSekliyle(
      otomatikSalonYerlesim(bolgeMasalarListe, bolgeId, {
        w: plan.genislik,
        h: plan.yukseklik,
      }, sekil),
      plan,
    ),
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
    masaSekli: "dikdortgen",
    duzenlendi: true,
  };
  const masaSalon: Record<string, MasaSalonYerlesim> = {};
  const ic = [
    { key: "1", x: 320, y: 180, sekil: "yuvarlak" as MasaSekil, w: 88, h: 88 },
    { key: "2", x: 520, y: 180, sekil: "dikdortgen" as MasaSekil, w: 110, h: 80 },
    { key: "3", x: 320, y: 340, sekil: "kare" as MasaSekil, w: 86, h: 86 },
    { key: "4", x: 520, y: 340, sekil: "dikdortgen" as MasaSekil, w: 110, h: 80 },
  ];
  const demoSekil = salonMasaSekli(salonPlani);
  for (const p of ic) {
    masaSalon[p.key] = masaSalonSekilUygula(
      {
        bolgeId: "ic-salon",
        x: p.x,
        y: p.y,
        w: p.w,
        h: p.h,
        sekil: demoSekil,
        rotasyon: 0,
      },
      demoSekil,
    );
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
  const sekil = salonMasaSekli(plan);
  sonMasalar = masalaraSalonSekilUygula(sonMasalar, sekil);
  return {
    masalar: sonMasalar,
    salonPlani: { ...plan, masaSekli: sekil },
  };
}

/** "Masa 12" → 12 */
export function masaNumarasi(ad: string): number | null {
  const m = /^Masa\s*(\d+)\s*$/i.exec(ad.trim());
  if (!m) return null;
  const n = parseInt(m[1]!, 10);
  return Number.isFinite(n) ? n : null;
}

export function enYuksekMasaNumarasi(masalar: Masa[]): number {
  return masalar.reduce((max, m) => {
    const n = masaNumarasi(m.ad);
    return n != null && n > max ? n : max;
  }, 0);
}

export type SalonIcerikSinir = { x: number; y: number; w: number; h: number };

export function salonBolgeIcerikSiniri(
  plan: SalonPlaniAyar,
  bolgeId: string,
  masalar: Masa[],
): SalonIcerikSinir | null {
  const sabitler = bolgeSabitOgeler(plan, bolgeId);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const dahil = (x: number, y: number, w: number, h: number) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + w);
    maxY = Math.max(maxY, y + h);
  };
  for (const m of masalar) {
    if (!m.salon || m.salon.bolgeId !== bolgeId) continue;
    dahil(m.salon.x, m.salon.y, m.salon.w, m.salon.h);
  }
  for (const s of sabitler) dahil(s.x, s.y, s.w, s.h);
  if (!Number.isFinite(minX)) return null;
  const pad = 28;
  return {
    x: Math.max(0, minX - pad),
    y: Math.max(0, minY - pad),
    w: Math.min(plan.genislik, maxX - minX + pad * 2),
    h: Math.min(plan.yukseklik, maxY - minY + pad * 2),
  };
}

function hucreDolu(
  x: number,
  y: number,
  w: number,
  h: number,
  masalar: Masa[],
  sabitler: SalonSabitOge[],
  bolgeId: string,
): boolean {
  const icinde = (ax: number, ay: number, aw: number, ah: number) =>
    x < ax + aw && x + w > ax && y < ay + ah && y + h > ay;
  for (const m of masalar) {
    if (!m.salon || m.salon.bolgeId !== bolgeId) continue;
    if (icinde(m.salon.x, m.salon.y, m.salon.w, m.salon.h)) return true;
  }
  for (const s of sabitler) {
    if (s.bolgeId !== bolgeId) continue;
    if (icinde(s.x, s.y, s.w, s.h)) return true;
  }
  return false;
}

function bosKonumlarBul(
  plan: SalonPlaniAyar,
  bolgeId: string,
  masalar: Masa[],
  adet: number,
): { x: number; y: number }[] {
  const sabitler = plan.sabitOgeler;
  const cellW = 96;
  const cellH = 80;
  const gap = 18;
  const pad = 40;
  const cols = Math.max(3, Math.floor((plan.genislik - pad * 2) / (cellW + gap)));
  const konumlar: { x: number; y: number }[] = [];
  for (let row = 0; row < 80 && konumlar.length < adet; row++) {
    for (let col = 0; col < cols && konumlar.length < adet; col++) {
      const x = pad + col * (cellW + gap);
      const y = pad + row * (cellH + gap);
      if (y + cellH > plan.yukseklik - pad) break;
      if (!hucreDolu(x, y, cellW, cellH, masalar, sabitler, bolgeId)) {
        konumlar.push({ x, y });
      }
    }
  }
  return konumlar;
}

export type BolgeMasaSayisiSonuc = {
  masalar: Masa[];
  plan: SalonPlaniAyar;
  eklendi: number;
  silindi: number;
  /** Açık adisyon nedeniyle silinemedi */
  atlanan: { id: string; ad: string }[];
};

export function bolgeMasaSayisiUygula(
  isletme: Isletme,
  masalar: Masa[],
  plan: SalonPlaniAyar,
  bolgeId: string,
  hedefSayi: number,
): BolgeMasaSayisiSonuc {
  const hedef = Math.max(0, Math.min(99, Math.floor(hedefSayi)));
  let sonMasalar = [...masalar];
  let sonPlan = { ...plan, duzenlendi: true as boolean | undefined };
  const bolgeListe = bolgeMasalar({ ...isletme, masalar: sonMasalar }, bolgeId);
  let mevcut = bolgeListe.length;
  let eklendi = 0;
  let silindi = 0;
  const atlanan: { id: string; ad: string }[] = [];

  if (hedef > mevcut) {
    const eklenecek = hedef - mevcut;
    const konumlar = bosKonumlarBul(sonPlan, bolgeId, sonMasalar, eklenecek);
    let siradakiNo = enYuksekMasaNumarasi(sonMasalar);
    let maxSira = sonMasalar.reduce((a, m) => Math.max(a, m.sira), 0);
    for (let i = 0; i < eklenecek; i++) {
      siradakiNo += 1;
      maxSira += 1;
      const konum = konumlar[i] ?? {
        x: 40 + (i % 5) * 114,
        y: 40 + Math.floor(i / 5) * 98,
      };
      const sekil = salonMasaSekli(sonPlan);
      const { w, h } = masaSekilBoyut(sekil);
      const salon: MasaSalonYerlesim = {
        bolgeId,
        x: konum.x,
        y: konum.y,
        w,
        h,
        sekil,
        rotasyon: 0,
      };
      sonMasalar.push({
        id: idUret("masa"),
        ad: `Masa ${siradakiNo}`,
        sira: maxSira,
        salon,
      });
      eklendi += 1;
    }
    mevcut = hedef;
  } else if (hedef < mevcut) {
    const silinecekAdet = mevcut - hedef;
    const bolgeSirali = bolgeMasalar({ ...isletme, masalar: sonMasalar }, bolgeId)
      .slice()
      .sort((a, b) => {
        const na = masaNumarasi(a.ad) ?? 0;
        const nb = masaNumarasi(b.ad) ?? 0;
        return nb - na;
      });
    let kalan = silinecekAdet;
    for (const m of bolgeSirali) {
      if (kalan <= 0) break;
      const acik = masaAcikAdisyonlar(isletme, m.id);
      if (acik.length > 0) {
        atlanan.push({ id: m.id, ad: m.ad });
        continue;
      }
      sonMasalar = sonMasalar.filter((x) => x.id !== m.id);
      silindi += 1;
      kalan -= 1;
    }
  }

  return { masalar: sonMasalar, plan: sonPlan, eklendi, silindi, atlanan };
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