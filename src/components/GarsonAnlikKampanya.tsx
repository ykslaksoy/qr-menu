"use client";

import { useCallback, useEffect, useState } from "react";
import { GARSON_KAMPANYA_SABLONLARI } from "@/lib/anlik-kampanya";
import type { Isletme, Urun } from "@/lib/store";

type AktifPayload = {
  id: string;
  ad: string;
  alUrunAd: string;
  hediyeUrunAd: string;
};

type Props = {
  isletme: Isletme;
};

export function GarsonAnlikKampanya({ isletme }: Props) {
  const urunler = isletme.urunler.filter((u) => u.aktif);
  const [aktif, setAktif] = useState<AktifPayload | null>(null);
  const [urunId, setUrunId] = useState(urunler[0]?.id ?? "");
  const [sureDk, setSureDk] = useState(60);
  const [maxHediye, setMaxHediye] = useState<number | "">(10);
  const [bildirimPush, setBildirimPush] = useState(true);
  const [mesaj, setMesaj] = useState<string | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);

  const yukle = useCallback(async () => {
    const r = await fetch(`/api/m/${isletme.slug}/anlik-kampanya`);
    if (!r.ok) return;
    const veri = (await r.json()) as { aktif: AktifPayload | null };
    setAktif(veri.aktif);
  }, [isletme.slug]);

  useEffect(() => {
    void yukle();
  }, [yukle]);

  async function baslat(sablon: (typeof GARSON_KAMPANYA_SABLONLARI)[number]) {
    const u = urunler.find((x) => x.id === urunId);
    if (!u) {
      setMesaj("Ürün seçin");
      return;
    }
    setYukleniyor(true);
    setMesaj(null);
    try {
      const yanit = await fetch(`/api/m/${isletme.slug}/anlik-kampanya`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          islem: "baslat",
          bildirimPush,
          kampanya: {
            ad: `${sablon.ad} — ${u.ad}`,
            alUrunId: u.id,
            alAdet: sablon.alAdet,
            hediyeUrunId: sablon.ayniUrun ? u.id : u.id,
            hediyeAdet: sablon.hediyeAdet,
            sureDk: sureDk > 0 ? sureDk : undefined,
            maxHediyeAdet: maxHediye === "" ? undefined : Number(maxHediye),
          },
        }),
      });
      const veri = (await yanit.json()) as { hata?: string; aktif?: AktifPayload; push?: { atlandi?: string } };
      if (!yanit.ok) throw new Error(veri.hata ?? "Hata");
      setAktif(veri.aktif ?? null);
      if (veri.push?.atlandi === "gunluk_limit") {
        setMesaj("Kampanya aktif; günlük push limiti doldu (mekân içi bildirim gönderildi).");
      } else {
        setMesaj("Kampanya başladı.");
      }
    } catch (e) {
      setMesaj(e instanceof Error ? e.message : "Başlatılamadı");
    } finally {
      setYukleniyor(false);
    }
  }

  async function durdur() {
    setYukleniyor(true);
    await fetch(`/api/m/${isletme.slug}/anlik-kampanya`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ islem: "durdur" }),
    });
    setAktif(null);
    setMesaj("Kampanya durduruldu.");
    setYukleniyor(false);
  }

  return (
    <section className="rounded-2xl border border-line bg-card p-4">
      <h2 className="text-lg font-semibold">Anlık kampanya</h2>
      {aktif ? (
        <div className="mt-2 space-y-2">
          <p className="text-sm font-medium text-brand">{aktif.ad}</p>
          <p className="text-xs text-muted">
            {aktif.alUrunAd} → hediye {aktif.hediyeUrunAd}
          </p>
          <button
            type="button"
            disabled={yukleniyor}
            className="rounded-lg bg-red-600 px-3 py-2 text-sm font-semibold text-white"
            onClick={() => void durdur()}
          >
            Durdur
          </button>
        </div>
      ) : (
        <div className="mt-3 space-y-3 text-sm">
          <label className="block">
            Ürün
            <select
              className="mt-1 w-full rounded-lg border border-line bg-background px-2 py-2"
              value={urunId}
              onChange={(e) => setUrunId(e.target.value)}
            >
              {urunler.map((u: Urun) => (
                <option key={u.id} value={u.id}>
                  {u.ad}
                </option>
              ))}
            </select>
          </label>
          <div className="flex flex-wrap gap-2">
            {GARSON_KAMPANYA_SABLONLARI.map((s) => (
              <button
                key={s.id}
                type="button"
                disabled={yukleniyor}
                className="rounded-full border border-brand/40 bg-brand/10 px-3 py-1.5 text-xs font-semibold"
                onClick={() => void baslat(s)}
              >
                {s.ad}
              </button>
            ))}
          </div>
          <div className="flex gap-3">
            <label className="flex-1">
              Süre (dk)
              <input
                type="number"
                min={0}
                className="mt-1 w-full rounded-lg border border-line px-2 py-1"
                value={sureDk}
                onChange={(e) => setSureDk(Number(e.target.value))}
              />
            </label>
            <label className="flex-1">
              Hediye tavanı
              <input
                type="number"
                min={1}
                className="mt-1 w-full rounded-lg border border-line px-2 py-1"
                value={maxHediye}
                onChange={(e) => setMaxHediye(e.target.value === "" ? "" : Number(e.target.value))}
              />
            </label>
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={bildirimPush}
              onChange={(e) => setBildirimPush(e.target.checked)}
            />
            Dışarı push bildirimi (limit: 3/gün)
          </label>
        </div>
      )}
      {mesaj ? <p className="mt-2 text-xs text-muted">{mesaj}</p> : null}
    </section>
  );
}