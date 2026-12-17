/** SSE / canlı olay otobüsü — personel ekranları (garson / mutfak). */

export type CanliOlay =
  | {
      tur: "siparis";
      masaAd?: string;
      masaId?: string;
      siparisId?: string;
      sorumluGarsonIdler?: string[];
      durum?: string;
      ts: number;
    }
  | {
      tur: "cagri";
      masaAd?: string;
      masaId?: string;
      siparisId?: string;
      sorumluGarsonIdler?: string[];
      ts: number;
    }
  | {
      tur: "hazir";
      masaAd?: string;
      masaId?: string;
      siparisId?: string;
      sorumluGarsonIdler?: string[];
      ts: number;
    }
  | {
      tur: "masa_talep";
      masaAd?: string;
      masaId?: string;
      sorumluGarsonIdler?: string[];
      ts: number;
    }
  | {
      tur: "adisyon_itiraz";
      masaAd?: string;
      masaId?: string;
      sorumluGarsonIdler?: string[];
      ts: number;
    }
  | { tur: "menu_guncelle"; ts: number }
  | {
      tur: "kampanya_basla";
      kampanyaId: string;
      ad: string;
      mesaj?: string;
      ts: number;
    }
  | { tur: "kampanya_bitir"; kampanyaId?: string; ts: number }
  | { tur: "ping"; ts: number };

type Dinleyici = (olay: CanliOlay) => void;

const aboneler = new Map<string, Set<Dinleyici>>();

export function canliAbone(slug: string, dinleyici: Dinleyici) {
  let set = aboneler.get(slug);
  if (!set) {
    set = new Set();
    aboneler.set(slug, set);
  }
  set.add(dinleyici);
  return () => {
    set!.delete(dinleyici);
    if (set!.size === 0) aboneler.delete(slug);
  };
}

export function canliYayin(slug: string, olay: CanliOlay) {
  const set = aboneler.get(slug);
  if (!set) return;
  for (const d of set) {
    try {
      d(olay);
    } catch {
      /* dinleyici hatası yayını bozmasın */
    }
  }
}
