"use client";

import { useEffect, useState } from "react";
import type { Isletme } from "@/lib/store";
import type { SadakatMusteriOzet } from "@/lib/sadakat";
import { gununHediyeleriAktif } from "@/lib/sadakat";

type Props = {
  slug: string;
  isletme: Isletme;
  masaId: string;
  siparisId?: string;
  disabled?: boolean;
  onHediye?: () => void;
  sadakatTelefon?: string;
  onTelefonDegisti?: (tel: string) => void;
};

export function GarsonSadakatPanel({
  slug,
  isletme,
  masaId,
  siparisId,
  disabled,
  onHediye,
  sadakatTelefon,
  onTelefonDegisti,
}: Props) {
  const aktif = Boolean(isletme.sadakat?.aktif);
  const [telefon, setTelefon] = useState(sadakatTelefon ?? "");
  const [ozet, setOzet] = useState<SadakatMusteriOzet | null>(null);
  const [hata, setHata] = useState("");
  const [islem, setIslem] = useState(false);
  const [secilenUrun, setSecilenUrun] = useState("");

  const gununIds = gununHediyeleriAktif(isletme);

  useEffect(() => {
    if (sadakatTelefon) setTelefon(sadakatTelefon);
  }, [sadakatTelefon]);

  async function ara() {
    if (!telefon.trim()) return;
    setHata("");
    const yanit = await fetch(`/api/m/${slug}/sadakat?telefon=${encodeURIComponent(telefon.trim())}`);
    const veri = await yanit.json();
    if (!yanit.ok) {
      setHata(veri.hata ?? "Sorgu başarısız");
      setOzet(null);
      return;
    }
    setOzet(veri.ozet ?? null);
    onTelefonDegisti?.(telefon.trim());
    if (!veri.kayitli) setHata("Üye değil — müşteri menüden kayıt olmalı");
  }

  async function hediyeKullan() {
    setIslem(true);
    setHata("");
    const yanit = await fetch(`/api/m/${slug}/sadakat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        islem: "hediye",
        telefon: telefon.trim(),
        masaId,
        siparisId,
        urunId: secilenUrun || undefined,
      }),
    });
    const veri = await yanit.json();
    setIslem(false);
    if (!yanit.ok) {
      setHata(veri.hata ?? "Hediye eklenemedi");
      return;
    }
    setOzet(veri.ozet ?? null);
    onHediye?.();
  }

  async function gununKaydet(ids: string[]) {
    setIslem(true);
    await fetch(`/api/m/${slug}/sadakat`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gununHediyeUrunIds: ids }),
    });
    setIslem(false);
  }

  if (!aktif) return null;

  return (
    <section className="rounded-2xl border border-amber-200/80 bg-amber-50/80 p-4">
      <h3 className="font-semibold text-amber-950">Sadakat</h3>
      <div className="mt-2 flex gap-2">
        <input
          type="tel"
          className="min-w-0 flex-1 rounded-xl border border-line bg-white px-3 py-2 text-sm"
          placeholder="Telefon"
          value={telefon}
          disabled={disabled}
          onChange={(e) => setTelefon(e.target.value)}
        />
        <button
          type="button"
          disabled={disabled || islem}
          onClick={() => void ara()}
          className="rounded-full bg-stone-800 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
        >
          Ara
        </button>
      </div>
      {ozet ? (
        <p className="mt-2 text-sm text-amber-950">
          {ozet.damga}/{ozet.damgaSayisi} damga · hediye: <strong>{ozet.bekleyenHediye}</strong>
        </p>
      ) : null}
      {ozet && ozet.bekleyenHediye > 0 ? (
        <div className="mt-2 space-y-2">
          {gununIds.length > 1 ? (
            <select
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
              value={secilenUrun}
              onChange={(e) => setSecilenUrun(e.target.value)}
            >
              <option value="">Günün hediyesini seçin</option>
              {gununIds.map((id) => {
                const u = isletme.urunler.find((x) => x.id === id);
                return (
                  <option key={id} value={id}>
                    {u?.ad ?? id}
                  </option>
                );
              })}
            </select>
          ) : null}
          <button
            type="button"
            disabled={disabled || islem}
            onClick={() => void hediyeKullan()}
            className="w-full rounded-full bg-brand py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            Hediyeyi ikram olarak ekle
          </button>
        </div>
      ) : null}
      <details className="mt-3 text-xs">
        <summary className="cursor-pointer font-semibold text-amber-900">Günün hediyesi</summary>
        <div className="mt-2 max-h-40 space-y-1 overflow-y-auto">
          {isletme.urunler
            .filter((u) => u.aktif)
            .map((u) => {
              const secili = gununIds.includes(u.id);
              return (
                <label key={u.id} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={secili}
                    disabled={disabled || islem}
                    onChange={(e) => {
                      const yeni = e.target.checked
                        ? [...gununIds, u.id]
                        : gununIds.filter((x) => x !== u.id);
                      void gununKaydet(yeni);
                    }}
                  />
                  <span>{u.ad}</span>
                </label>
              );
            })}
        </div>
      </details>
      {hata ? <p className="mt-2 text-xs text-red-700">{hata}</p> : null}
    </section>
  );
}