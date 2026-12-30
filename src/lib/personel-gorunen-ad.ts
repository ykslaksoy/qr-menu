/** Kullanıcı kaydındaki ad veya e-postadan okunur etiket. */
export function kullaniciGorunenAd(kullanici: { email: string; ad?: string | null }): string {
  const kayitli = kullanici.ad?.trim();
  if (kayitli) return kayitli;
  return personelGorunenAd(kullanici.email);
}

/** Garson / yönetici adı — e-posta yerel kısmından okunur etiket. */
export function personelGorunenAd(email: string): string {
  const yerel = email.split("@")[0]?.trim() ?? "garson";
  const parcalar = yerel.replace(/[._+-]+/g, " ").split(/\s+/).filter(Boolean);
  if (parcalar.length === 0) return "Garson";
  return parcalar
    .map((p) => (p.length <= 2 ? p.toUpperCase() : p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()))
    .join(" ");
}

export type GarsonKaynak = { userId: string; ad: string };

export function garsonKaynakFromUser(user: { id: string; email: string; ad?: string | null }): GarsonKaynak {
  return { userId: user.id, ad: kullaniciGorunenAd(user) };
}