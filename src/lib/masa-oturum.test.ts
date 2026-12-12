import { describe, expect, it, beforeEach } from "vitest";
import { katilQrTokenCoz, katilQrTokenUret } from "@/lib/masa-imza";
import {
  PIN_MAX_DENEME,
  masaCihazKontrol,
  masaKatilQrGecerliMi,
  masaOturumAc,
  masaOturumKapat,
  masaPinDene,
} from "@/lib/masa-oturum";
import { masaGuvenlikAl } from "@/lib/masa-oturum-client";
import { ornekIsletme as storeOrnek } from "@/lib/store";

function guvenlikliIsletme() {
  let i = storeOrnek("Test Kafe", "test-masa-guv");
  i = {
    ...i,
    masaGuvenlik: {
      aktif: true,
      masalar: {},
      taramaLog: [],
    },
  };
  return i;
}

describe("masa oturum", () => {
  beforeEach(() => {
    process.env.SOFRA_SESSION_SECRET = "test-secret-for-masa-oturum";
  });

  it("katıl QR oturum boyunca sabit, kapanınca geçersiz", () => {
    let isletme = guvenlikliIsletme();
    const masaId = isletme.masalar[0]!.id;
    isletme = masaOturumAc(isletme, masaId, "cihaz-a");
    const g1 = masaGuvenlikAl(isletme).masalar[masaId]!;
    const t1 = katilQrTokenUret(isletme.slug, masaId, g1.oturumKimligi!);
    const t2 = katilQrTokenUret(isletme.slug, masaId, g1.oturumKimligi!);
    expect(t1).toBe(t2);
    expect(masaKatilQrGecerliMi(isletme, isletme.slug, masaId, t1)).toBe(true);
    isletme = masaOturumKapat(isletme, masaId);
    expect(masaKatilQrGecerliMi(isletme, isletme.slug, masaId, t1)).toBe(false);
    isletme = masaOturumAc(isletme, masaId, "cihaz-b");
    const g2 = masaGuvenlikAl(isletme).masalar[masaId]!;
    expect(g2.oturumKimligi).not.toBe(g1.oturumKimligi);
    expect(masaKatilQrGecerliMi(isletme, isletme.slug, masaId, t1)).toBe(false);
    expect(katilQrTokenCoz(t1)?.oturumKimligi).toBe(g1.oturumKimligi);
  });

  it("PIN beş yanlış denemede kilitler", () => {
    let isletme = guvenlikliIsletme();
    const masaId = isletme.masalar[0]!.id;
    isletme = masaOturumAc(isletme, masaId, "birincil");
    const pin = masaGuvenlikAl(isletme).masalar[masaId]!.pin!;
    for (let i = 0; i < PIN_MAX_DENEME - 1; i++) {
      const r = masaPinDene(isletme, masaId, "yeni", "0000");
      isletme = r.isletme;
      expect(r.sonuc.durum).toBe("yanlis");
    }
    const son = masaPinDene(isletme, masaId, "yeni", "0000");
    expect(son.sonuc.durum).toBe("kilitli");
    const kontrol = masaCihazKontrol(son.isletme, masaId, "yeni");
    expect(kontrol.durum).toBe("pin_kilitli");
    const ok = masaPinDene(son.isletme, masaId, "yeni", pin);
    expect(ok.sonuc.durum).toBe("kilitli");
  });
});