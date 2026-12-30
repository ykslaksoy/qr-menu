import type { IsletmeRol } from "@prisma/client";
import { garsonGorunenAd, garsonSorumluMasaSayisi, masaSorumluGuncelle } from "@/lib/sorumlu-masa";
import type { Isletme } from "@/lib/store";

export const PERSONEL_ROL_ETIKET: Record<IsletmeRol, string> = {
  GARSON: "Garson",
  MUTFAK: "Mutfak",
  YONETICI: "Şube yöneticisi",
};

export const PERSONEL_ROL_SECENEKLERI: IsletmeRol[] = ["GARSON", "MUTFAK", "YONETICI"];

export function personelGorunenAd(ad: string, email: string, userAd?: string | null): string {
  const t = ad.trim();
  if (t) return t;
  return garsonGorunenAd(email, userAd);
}

export function personelSorumluluklariTemizle(isletme: Isletme, userId: string): Isletme {
  const masaIdler = isletme.masalar.filter((m) => (m.sorumluGarsonIdler ?? []).includes(userId)).map((m) => m.id);
  if (masaIdler.length === 0) return isletme;
  return {
    ...isletme,
    masalar: masaSorumluGuncelle(isletme.masalar, masaIdler, userId, false),
  };
}

export function personelListeSatirHazirla(
  isletme: Isletme,
  uye: {
    id: string;
    userId: string;
    rol: IsletmeRol;
    ad: string;
    aktif: boolean;
    user: { email: string; ad?: string | null };
  },
) {
  return {
    uyeId: uye.id,
    userId: uye.userId,
    ad: personelGorunenAd(uye.ad, uye.user.email, uye.user.ad),
    email: uye.user.email,
    rol: uye.rol,
    rolEtiket: PERSONEL_ROL_ETIKET[uye.rol],
    aktif: uye.aktif,
    sorumluMasaSayisi: uye.rol === "GARSON" ? garsonSorumluMasaSayisi(isletme, uye.userId) : 0,
  };
}