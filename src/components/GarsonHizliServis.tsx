"use client";

import { useMemo, useState } from "react";
import { formatTl } from "@/lib/abonelik";
import { HIZLI_SERVIS_GERI_AL_MS } from "@/lib/dijital-adisyon";
import type { Siparis } from "@/lib/store";

type Urun = { id: string; ad: string; fiyat: number };

type Props = {
  urunler: Urun[];
  slug: string;
  masaId: string;
  disabled?: boolean;
  sonHizli?: Siparis | null;
  onTamam: () => void;
};

export function GarsonHizliServis({ urunler, slug, masaId, disabled, sonHizli, onTamam }: Props) {
  const [adetler, setAdetler] = useState<Record<string, number>>({});
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [hata, setHata] = useState("");

  const geriAlAcik = useMemo(() => {
    if (!sonHizli?.hizliServis || sonHizli.durum !== "servis") return false;
    return Date.now() - sonHizli.olusturulma <= HIZLI_SERVIS_GERI_AL_MS;
  }, [sonHizli]);

  async function servisEt(urunId: string, adet: number) {
    if (disabled || gonderiliyor || adet < 1) return;
    setGonderiliyor(true);
    setHata("");
    try {
      const yanit = await fetch(`/api/m/${slug}/siparis`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ masaId, hizliServis: { urunId, adet } }),
      });
      const json = (await yanit.json()) as { hata?: string };
      if (!yanit.ok) {
        setHata(json.hata ?? "Kaydedilemedi");
        return;
      }
      setAdetler((p) => ({ ...p, [urunId]: 1 }));
      onTamam();
    } finally {
      setGonderiliyor(false);
    }
  }

  async function geriAl() {
    if (!geriAlAcik || gonderiliyor) return;
    setGonderiliyor(true);
    setHata("");
    try {
      const yanit = await fetch(`/api/m/${slug}/siparis`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ masaId, hizliServisGeriAl: true }),
      });
      const json = (await yanit.json()) as { hata?: string };
      if (!yanit.ok) setHata(json.hata ?? "Geri alınamadı");
      else onTamam();
    } finally {
      setGonderiliyor(false);
    }
  }

  if (urunler.length === 0) return null;

  return (
    <section className="rounded-2xl border-2 border-brand/30 bg-brand/5 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Hızlı servis</h2>
        {geriAlAcik ? (
          <button
            type="button"
            disabled={disabled || gonderiliyor}
            onClick={() => void geriAl()}
            className="rounded-full border border-red-300 bg-white px-3 py-1 text-xs font-semibold text-red-700"
          >
            Son girişi geri al
          </button>
        ) : null}
      </div>
      <p className="mt-1 text-[11px] text-muted">Dolaşarak servis — doğrudan «servis edildi» olarak düşer.</p>
      <ul className="mt-3 space-y-2">
        {urunler.map((u) => {
          const adet = adetler[u.id] ?? 1;
          return (
            <li key={u.id} className="flex items-center gap-2 rounded-xl border border-line bg-card p-2">
              <div className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{u.ad}</span>
                <span className="text-xs text-muted">{formatTl(u.fiyat)}</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={disabled || gonderiliyor}
                  onClick={() => setAdetler((p) => ({ ...p, [u.id]: Math.max(1, adet - 1) }))}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-lg font-bold"
                  aria-label="Azalt"
                >
                  −
                </button>
                <span className="w-8 text-center text-sm font-semibold tabular-nums">{adet}</span>
                <button
                  type="button"
                  disabled={disabled || gonderiliyor}
                  onClick={() => setAdetler((p) => ({ ...p, [u.id]: Math.min(99, adet + 1) }))}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-lg font-bold"
                  aria-label="Artır"
                >
                  +
                </button>
              </div>
              <button
                type="button"
                disabled={disabled || gonderiliyor}
                onClick={() => void servisEt(u.id, adet)}
                className="shrink-0 rounded-full bg-brand px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                Servis
              </button>
              <button
                type="button"
                disabled={disabled || gonderiliyor}
                onClick={() => void servisEt(u.id, 1)}
                className="shrink-0 rounded-full border border-brand px-2.5 py-2 text-xs font-bold text-brand disabled:opacity-50"
                title="+1 anında"
              >
                +1
              </button>
            </li>
          );
        })}
      </ul>
      {hata ? <p className="mt-2 text-xs text-red-600">{hata}</p> : null}
    </section>
  );
}