import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

function secret() {
  return process.env.SOFRA_SESSION_SECRET || process.env.AUTH_SECRET || "";
}

function imzala(veri: string) {
  return createHmac("sha256", secret()).update(veri).digest("base64url");
}

function imzaDogrula(veri: string, imza: string) {
  if (!secret()) return false;
  const beklenen = Buffer.from(imzala(veri));
  const gelen = Buffer.from(imza);
  if (beklenen.length !== gelen.length) return false;
  return timingSafeEqual(beklenen, gelen);
}

/** Cihaz tarama oturum kodu (log + 30 dk kuralı). */
export function cihazOturumKoduUret(slug: string, masaId: string, cihazId: string) {
  const kod = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  if (!secret()) return { kod, token: kod };
  const exp = Date.now() + 7 * 86400000;
  const veri = `co.${slug}.${masaId}.${cihazId}.${kod}.${exp}`;
  return { kod, token: `${veri}.${imzala(veri)}` };
}

export function cihazOturumTokenCoz(token: string): { slug: string; masaId: string; cihazId: string; kod: string } | null {
  if (!secret() || !token.startsWith("co.")) return null;
  const parcalar = token.split(".");
  if (parcalar.length !== 7) return null;
  const veri = parcalar.slice(0, 6).join(".");
  if (!imzaDogrula(veri, parcalar[6]!)) return null;
  if (Number(parcalar[5]) < Date.now()) return null;
  return { slug: parcalar[1]!, masaId: parcalar[2]!, cihazId: parcalar[3]!, kod: parcalar[4]! };
}

/** Masa ekranı dönen QR — ~30 sn geçerli. */
export function donenQrTokenUret(slug: string, masaId: string) {
  const exp = Date.now() + 35_000;
  if (!secret()) {
    return `${slug}.${masaId}.${exp}`;
  }
  const veri = `dq.${slug}.${masaId}.${exp}`;
  return `${veri}.${imzala(veri)}`;
}

export function donenQrTokenCoz(token: string): { slug: string; masaId: string } | null {
  if (!secret()) {
    const p = token.split(".");
    if (p.length !== 3) return null;
    if (Number(p[2]) < Date.now()) return null;
    return { slug: p[0]!, masaId: p[1]! };
  }
  if (!token.startsWith("dq.")) return null;
  const parcalar = token.split(".");
  if (parcalar.length !== 5) return null;
  const veri = parcalar.slice(0, 4).join(".");
  if (!imzaDogrula(veri, parcalar[4]!)) return null;
  if (Number(parcalar[3]) < Date.now()) return null;
  return { slug: parcalar[1]!, masaId: parcalar[2]! };
}

/**
 * Masaya katıl QR — oturum kimliğine bağlı, oturum boyunca sabit.
 * Süre dolmaz; masa kapanınca veya yeni oturumda oturumKimligi değişince geçersiz olur.
 */
export function katilQrTokenUret(slug: string, masaId: string, oturumKimligi: string) {
  if (!secret()) {
    return `${slug}.${masaId}.${oturumKimligi}`;
  }
  const veri = `kj.${slug}.${masaId}.${oturumKimligi}`;
  return `${veri}.${imzala(veri)}`;
}

export function katilQrTokenCoz(
  token: string,
): { slug: string; masaId: string; oturumKimligi: string } | null {
  if (!secret()) {
    const p = token.split(".");
    if (p.length !== 3) return null;
    return { slug: p[0]!, masaId: p[1]!, oturumKimligi: p[2]! };
  }
  if (!token.startsWith("kj.")) return null;
  const parcalar = token.split(".");
  if (parcalar.length === 5) {
    const veri = parcalar.slice(0, 4).join(".");
    if (!imzaDogrula(veri, parcalar[4]!)) return null;
    return {
      slug: parcalar[1]!,
      masaId: parcalar[2]!,
      oturumKimligi: parcalar[3]!,
    };
  }
  return null;
}

export function postgresMi() {
  const u = process.env.DATABASE_URL ?? "";
  return u.startsWith("postgresql://") || u.startsWith("postgres://");
}