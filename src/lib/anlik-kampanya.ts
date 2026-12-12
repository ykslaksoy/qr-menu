import { istanbulGun } from "@/lib/sadakat";
import {
  idUret,
  masaAcikAdisyon,
  siparisAktifMi,
  type Isletme,
  type SiparisKalemi,
  type Urun,
} from "@/lib/store";

export const KAMPANYA_PUSH_GUNLUK_LIMIT = 3;

export type AnlikKampanya = {
  id: string;
  ad: string;
  alUrunId: string;
  alAdet: number;
  hediyeUrunId: string;
  hediyeAdet: number;
  baslangic: number;
  /** ms cinsinden bitiş */
  bitis?: number;
  maxHediyeAdet?: number;
  verilenHediyeAdet: number;
};

export type PushAbone = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  onayTs: number;
  kvkkTicariOnay: boolean;
};

export type KampanyaPushGunluk = {
  tarih: string;
  adet: number;
};

export const GARSON_KAMPANYA_SABLONLARI = [
  { id: "2-1", ad: "2 al 1 hediye", alAdet: 2, hediyeAdet: 1, ayniUrun: true },
  { id: "3-1", ad: "3 al 1 hediye", alAdet: 3, hediyeAdet: 1, ayniUrun: true },
  { id: "1-1", ad: "1 al 1 hediye", alAdet: 1, hediyeAdet: 1, ayniUrun: true },
] as const;

export function anlikKampanyaBakim(isletme: Isletme, simdi = Date.now()): Isletme {
  const k = isletme.anlikKampanya;
  if (!k) return isletme;
  if (k.bitis && simdi >= k.bitis) {
    return { ...isletme, anlikKampanya: undefined };
  }
  if (k.maxHediyeAdet != null && k.verilenHediyeAdet >= k.maxHediyeAdet) {
    return { ...isletme, anlikKampanya: undefined };
  }
  return isletme;
}

export function aktifAnlikKampanya(isletme: Isletme, simdi = Date.now()): AnlikKampanya | null {
  const i = anlikKampanyaBakim(isletme, simdi);
  return i.anlikKampanya ?? null;
}

export function kampanyaUrunRozetleri(k: AnlikKampanya): Set<string> {
  return new Set([k.alUrunId, k.hediyeUrunId]);
}

function urunAdBul(isletme: Isletme, urunId: string): string {
  return isletme.urunler.find((u) => u.id === urunId)?.ad ?? "Ürün";
}

export type AnlikKampanyaBaslatGirdi = {
  ad: string;
  alUrunId: string;
  alAdet: number;
  hediyeUrunId: string;
  hediyeAdet: number;
  sureDk?: number;
  maxHediyeAdet?: number;
};

export function anlikKampanyaBaslat(
  isletme: Isletme,
  girdi: AnlikKampanyaBaslatGirdi,
  simdi = Date.now(),
): { isletme: Isletme; kampanya: AnlikKampanya; hata?: string } {
  if (girdi.alAdet < 1 || girdi.hediyeAdet < 1) {
    return { isletme, kampanya: null as unknown as AnlikKampanya, hata: "Adetler geçersiz" };
  }
  const al = isletme.urunler.find((u) => u.id === girdi.alUrunId && u.aktif);
  const hediye = isletme.urunler.find((u) => u.id === girdi.hediyeUrunId && u.aktif);
  if (!al || !hediye) return { isletme, kampanya: null as unknown as AnlikKampanya, hata: "Ürün bulunamadı" };

  const kampanya: AnlikKampanya = {
    id: idUret("kampanya"),
    ad: girdi.ad.trim() || `${girdi.alAdet} al ${girdi.hediyeAdet} hediye`,
    alUrunId: girdi.alUrunId,
    alAdet: girdi.alAdet,
    hediyeUrunId: girdi.hediyeUrunId,
    hediyeAdet: girdi.hediyeAdet,
    baslangic: simdi,
    bitis: girdi.sureDk ? simdi + girdi.sureDk * 60_000 : undefined,
    maxHediyeAdet: girdi.maxHediyeAdet,
    verilenHediyeAdet: 0,
  };
  return { isletme: { ...isletme, anlikKampanya: kampanya }, kampanya };
}

export function anlikKampanyaDurdur(isletme: Isletme): Isletme {
  if (!isletme.anlikKampanya) return isletme;
  return { ...isletme, anlikKampanya: undefined };
}

function kalemAlAdedi(kalem: SiparisKalemi, alUrunId: string): number {
  if (kalem.ikram || kalem.anlikKampanyaId) return 0;
  if (kalem.urunId !== alUrunId) return 0;
  return kalem.adet;
}

function hediyeKalemOlustur(
  isletme: Isletme,
  kampanya: AnlikKampanya,
  hediyeUrun: Urun,
  adet: number,
): SiparisKalemi {
  return {
    kalemId: idUret("kalem"),
    urunId: hediyeUrun.id,
    ad: `${kampanya.ad}: ${hediyeUrun.ad} (hediye)`,
    fiyat: 0,
    adet,
    ikram: true,
    anlikKampanyaId: kampanya.id,
    kanal: "qr",
  };
}

/** Sipariş kaydı sonrası çağrılır (döngüsel import yok). */
export function isletmeKampanyaSonrasi(
  isletme: Isletme,
  masaId: string,
  yeniKalemler: SiparisKalemi[],
): Isletme {
  const acik = masaAcikAdisyon(isletme, masaId);
  return anlikKampanyaSipariseUygula(isletme, masaId, yeniKalemler, acik?.id);
}

/** Yeni eklenen kalemlerden doğan hediyeleri açık adisyona ekler; kota günceller. */
export function anlikKampanyaSipariseUygula(
  isletme: Isletme,
  masaId: string,
  yeniKalemler: SiparisKalemi[],
  siparisId?: string,
): Isletme {
  let i = anlikKampanyaBakim(isletme);
  const kampanya = i.anlikKampanya;
  if (!kampanya) return i;

  const alToplam = yeniKalemler.reduce((a, k) => a + kalemAlAdedi(k, kampanya.alUrunId), 0);
  if (alToplam < kampanya.alAdet) return i;

  const setSayisi = Math.floor(alToplam / kampanya.alAdet);
  let hediyeAdet = setSayisi * kampanya.hediyeAdet;
  if (kampanya.maxHediyeAdet != null) {
    const kalan = kampanya.maxHediyeAdet - kampanya.verilenHediyeAdet;
    hediyeAdet = Math.min(hediyeAdet, Math.max(0, kalan));
  }
  if (hediyeAdet < 1) return i;

  const hediyeUrun = i.urunler.find((u) => u.id === kampanya.hediyeUrunId);
  if (!hediyeUrun) return i;

  const acik =
    (siparisId ? i.siparisler.find((s) => s.id === siparisId && siparisAktifMi(s)) : null) ??
    masaAcikAdisyon(i, masaId);
  if (!acik) return i;

  const hediyeKalem = hediyeKalemOlustur(i, kampanya, hediyeUrun, hediyeAdet);
  const guncelKampanya: AnlikKampanya = {
    ...kampanya,
    verilenHediyeAdet: kampanya.verilenHediyeAdet + hediyeAdet,
  };
  let sonraki: Isletme = {
    ...i,
    anlikKampanya: guncelKampanya,
    siparisler: i.siparisler.map((s) =>
      s.id === acik.id ? { ...s, kalemler: [...s.kalemler, hediyeKalem] } : s,
    ),
  };
  sonraki = anlikKampanyaBakim(sonraki);
  return sonraki;
}

export function pushAboneSayisi(isletme: Isletme): number {
  return (isletme.pushAboneler ?? []).filter((a) => a.kvkkTicariOnay).length;
}

export function kampanyaPushGonderilebilirMi(isletme: Isletme, tarih = istanbulGun()): boolean {
  const gun = isletme.kampanyaPushGunluk;
  if (!gun || gun.tarih !== tarih) return true;
  return gun.adet < KAMPANYA_PUSH_GUNLUK_LIMIT;
}

export function kampanyaPushSayacArtir(isletme: Isletme, tarih = istanbulGun()): Isletme {
  const gun = isletme.kampanyaPushGunluk;
  if (!gun || gun.tarih !== tarih) {
    return { ...isletme, kampanyaPushGunluk: { tarih, adet: 1 } };
  }
  return { ...isletme, kampanyaPushGunluk: { tarih, adet: gun.adet + 1 } };
}

export type KampanyaGunSonuSatir = {
  kampanyaId: string;
  kampanyaAd: string;
  adet: number;
  deger: number;
};

/** Ödenmiş ve açık siparişlerdeki kampanya hediye kalemleri */
export function anlikKampanyaGunSonu(
  isletme: Isletme,
  siparisler: import("@/lib/store").Siparis[],
): KampanyaGunSonuSatir[] {
  const map = new Map<string, KampanyaGunSonuSatir>();
  for (const s of siparisler) {
    if (s.tur && s.tur !== "siparis") continue;
    for (const k of s.kalemler) {
      if (!k.anlikKampanyaId) continue;
      const urun = isletme.urunler.find((u) => u.id === k.urunId);
      const birim = urun?.fiyat ?? k.fiyat;
      const onceki = map.get(k.anlikKampanyaId) ?? {
        kampanyaId: k.anlikKampanyaId,
        kampanyaAd: k.ad.split(":")[0]?.trim() || k.anlikKampanyaId,
        adet: 0,
        deger: 0,
      };
      onceki.adet += k.adet;
      onceki.deger += birim * k.adet;
      map.set(k.anlikKampanyaId, onceki);
    }
  }
  return [...map.values()];
}

export function musteriKampanyaPayload(k: AnlikKampanya, isletme: Isletme) {
  return {
    id: k.id,
    ad: k.ad,
    alUrunId: k.alUrunId,
    hediyeUrunId: k.hediyeUrunId,
    alAdet: k.alAdet,
    hediyeAdet: k.hediyeAdet,
    baslangic: k.baslangic,
    bitis: k.bitis ?? null,
    alUrunAd: urunAdBul(isletme, k.alUrunId),
    hediyeUrunAd: urunAdBul(isletme, k.hediyeUrunId),
  };
}