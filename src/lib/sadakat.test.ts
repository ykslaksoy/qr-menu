import { describe, expect, it } from "vitest";
import { damgaEkle, istanbulGun, telefonNormalize, varsayilanSadakatAyarlari } from "@/lib/sadakat";
import { ornekIsletme, type Siparis } from "@/lib/store";

describe("sadakat", () => {
  it("istanbulGun YYYY-MM-DD formatında", () => {
    expect(istanbulGun(new Date("2026-06-15T12:00:00Z"))).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("telefon normalize", () => {
    expect(telefonNormalize("0532 111 22 33")).toBe("905321112233");
  });

  it("damga ödeme sonrası birikir", () => {
    let isletme = ornekIsletme("Test", "test");
    const urunId = isletme.urunler[0]!.id;
    isletme = {
      ...isletme,
      sadakat: {
        ...varsayilanSadakatAyarlari(),
        aktif: true,
        damgaSayisi: 3,
        varsayilanHediyeUrunId: urunId,
      },
      sadakatUyeler: {
        "905321112233": {
          telefon: "05321112233",
          kvkkOnay: true,
          kayit: 1,
          kampanyalar: { varsayilan: { damga: 0, bekleyenHediye: 0 } },
        },
      },
    };
    const siparis: Siparis = {
      id: "s1",
      masaId: isletme.masalar[0]!.id,
      masaAd: "1",
      kalemler: [
        { urunId, ad: "Ürün", fiyat: 10, adet: 2 },
      ],
      durum: "odendi",
      olusturulma: 1,
      stokDusuldu: true,
    };
    const son = damgaEkle(isletme, "05321112233", siparis);
    expect(son.sadakatUyeler?.["905321112233"]?.kampanyalar.varsayilan?.damga).toBe(2);
  });
});