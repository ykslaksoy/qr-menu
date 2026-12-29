import { canliYayin, type CanliOlay } from "@/lib/canli-bus";
import { cagriMi } from "@/lib/garson-istasyon";
import type { Isletme, Masa, Siparis } from "@/lib/store";

/** GARSON kullanıcı kimlikleri (IsletmeUye.userId). */
export type GarsonOzet = { uyeId: string; userId: string; ad: string; email: string };

export const SORUMLU_ESKALASYON_MS = 60_000;

export function masaSorumluGarsonIdler(masa: Masa): string[] {
  return masa.sorumluGarsonIdler ?? [];
}

export function garsonMasadaSorumluMu(masa: Masa, userId: string): boolean {
  return masaSorumluGarsonIdler(masa).includes(userId);
}

export function garsonSorumluMasaIdler(isletme: Isletme, userId: string): string[] {
  return isletme.masalar
    .filter((m) => garsonMasadaSorumluMu(m, userId))
    .map((m) => m.id);
}

export function garsonSorumluMasaSayisi(isletme: Isletme, userId: string): number {
  return garsonSorumluMasaIdler(isletme, userId).length;
}

export function garsonBasHarfi(ad: string): string {
  const t = ad.trim();
  if (!t) return "?";
  const parcalar = t.split(/\s+/).filter(Boolean);
  if (parcalar.length >= 2) {
    return `${parcalar[0]![0] ?? ""}${parcalar[1]![0] ?? ""}`.toLocaleUpperCase("tr-TR");
  }
  return t.slice(0, 2).toLocaleUpperCase("tr-TR");
}

export function garsonGorunenAd(email: string, kayitliAd?: string | null): string {
  const kayitli = kayitliAd?.trim();
  if (kayitli) return kayitli;
  const yerel = email.split("@")[0] ?? email;
  return yerel.replace(/\./g, " ").replace(/\d+$/, "").trim() || email;
}

export function siparisBekleyenUstlenme(s: Siparis): boolean {
  if (cagriMi(s)) return !s.garsonUstlenen;
  if (!s.tur || s.tur === "siparis") {
    if (s.durum === "hazir") return !s.garsonServis;
    if (s.durum === "yeni") return true;
  }
  return false;
}

/** Bu garson canlı bip / push almalı mı? */
export function sorumluCanliBildirimBenim(
  userId: string | null | undefined,
  isletme: Isletme,
  opts: {
    masaId?: string;
    olayTs: number;
    simdi?: number;
    ilgiliSiparis?: Siparis | null;
  },
): boolean {
  if (!userId) return true;
  const { masaId, olayTs, simdi = Date.now(), ilgiliSiparis } = opts;
  if (!masaId) return true;
  const masa = isletme.masalar.find((m) => m.id === masaId);
  const sorumlular = masa ? masaSorumluGarsonIdler(masa) : [];
  if (sorumlular.length === 0) return true;
  if (sorumlular.includes(userId)) return true;
  if (ilgiliSiparis && !siparisBekleyenUstlenme(ilgiliSiparis)) return false;
  if (simdi - olayTs >= SORUMLU_ESKALASYON_MS) return true;
  return false;
}

export function masaSorumluGuncelle(
  masalar: Masa[],
  masaIdler: string[],
  userId: string,
  ekle: boolean,
): Masa[] {
  const set = new Set(masaIdler);
  return masalar.map((m) => {
    if (!set.has(m.id)) return m;
    const mevcut = new Set(masaSorumluGarsonIdler(m));
    if (ekle) mevcut.add(userId);
    else mevcut.delete(userId);
    const sonraki = [...mevcut];
    if (sonraki.length === 0) {
      const { sorumluGarsonIdler: _, ...rest } = m;
      return rest;
    }
    return { ...m, sorumluGarsonIdler: sonraki };
  });
}

export function masaTekSorumluAta(
  masalar: Masa[],
  masaIdler: string[],
  userId: string,
): Masa[] {
  const set = new Set(masaIdler);
  return masalar.map((m) => {
    if (!set.has(m.id)) return m;
    if (!userId) {
      const { sorumluGarsonIdler: _, ...rest } = m;
      return rest;
    }
    return { ...m, sorumluGarsonIdler: [userId] };
  });
}

export function canliOlayMasaPayload(isletme: Isletme, masaId: string | undefined) {
  if (!masaId) return {};
  const masa = isletme.masalar.find((m) => m.id === masaId);
  const sorumluGarsonIdler = masa ? masaSorumluGarsonIdler(masa) : [];
  return {
    masaId,
    sorumluGarsonIdler: sorumluGarsonIdler.length ? sorumluGarsonIdler : undefined,
  };
}

export function demoSorumluGarsonlaraBol(isletme: Isletme, garson1Id: string, garson2Id: string): Isletme {
  return {
    ...isletme,
    masalar: isletme.masalar.map((m, i) => ({
      ...m,
      sorumluGarsonIdler: i % 2 === 0 ? [garson1Id] : [garson2Id],
    })),
  };
}

export function canliYayinMasa(
  slug: string,
  isletme: Isletme,
  masaId: string | undefined,
  olay: CanliOlay,
) {
  const pay = canliOlayMasaPayload(isletme, masaId);
  canliYayin(slug, { ...olay, ...pay });
}