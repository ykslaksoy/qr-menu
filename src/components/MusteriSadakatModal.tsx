"use client";

import { useCallback, useEffect, useState } from "react";
import type { SadakatMusteriOzet } from "@/lib/sadakat";

const STORAGE_ONEK = "sofra-sadakat-tel-";

type Props = {
  slug: string;
  aktif: boolean;
  damgaSayisi: number;
  kvkkMetin?: string | null;
  onKayitli?: (ozet: SadakatMusteriOzet | null) => void;
};

export function MusteriSadakatModal({ slug, aktif, damgaSayisi, kvkkMetin, onKayitli }: Props) {
  const [acik, setAcik] = useState(false);
  const [telefon, setTelefon] = useState("");
  const [kvkk, setKvkk] = useState(false);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState("");
  const [ozet, setOzet] = useState<SadakatMusteriOzet | null>(null);

  const ilerleme = useCallback(async (tel: string) => {
    const yanit = await fetch(`/api/m/${slug}/sadakat?telefon=${encodeURIComponent(tel)}`);
    if (!yanit.ok) return;
    const veri = await yanit.json();
    if (veri.ozet) {
      setOzet(veri.ozet);
      onKayitli?.(veri.ozet);
    }
  }, [slug, onKayitli]);

  useEffect(() => {
    if (!aktif) return;
    try {
      const kayitli = localStorage.getItem(STORAGE_ONEK + slug);
      if (kayitli) {
        setTelefon(kayitli);
        void ilerleme(kayitli);
      }
    } catch {
      /* storage kapalı */
    }
  }, [aktif, slug, ilerleme]);

  async function kaydet() {
    setYukleniyor(true);
    setHata("");
    const yanit = await fetch(`/api/m/${slug}/sadakat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ telefon, kvkkOnay: kvkk }),
    });
    const veri = await yanit.json();
    setYukleniyor(false);
    if (!yanit.ok) {
      setHata(veri.hata ?? "Kayıt başarısız");
      return;
    }
    try {
      localStorage.setItem(STORAGE_ONEK + slug, telefon.trim());
    } catch {
      /* */
    }
    setOzet(veri.ozet ?? null);
    onKayitli?.(veri.ozet ?? null);
    setAcik(false);
  }

  if (!aktif) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setAcik(true)}
        className="shrink-0 rounded-full border border-line bg-white/90 px-3 py-1.5 text-xs font-semibold shadow-sm"
      >
        {ozet ? `Damga ${ozet.damga}/${ozet.damgaSayisi}` : "Sadakat kartı"}
      </button>

      {acik ? (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-2xl bg-card p-5 shadow-xl">
            <h2 className="text-lg font-semibold">Sadakat kartı</h2>
            <p className="mt-1 text-sm text-muted">
              {damgaSayisi} damgada bir hediye ürün kazanın. Ödeme sonrası damga işlenir.
            </p>
            {ozet ? (
              <div className="mt-4 rounded-xl border border-line bg-black/[0.03] p-3 text-sm">
                <p>
                  İlerleme: <strong>{ozet.damga}</strong> / {ozet.damgaSayisi} damga
                </p>
                {ozet.bekleyenHediye > 0 ? (
                  <p className="mt-1 text-emerald-800">
                    Kullanılabilir hediye: <strong>{ozet.bekleyenHediye}</strong> (garsona söyleyin)
                  </p>
                ) : null}
              </div>
            ) : null}
            <label className="mt-4 block text-sm">
              Cep telefonu
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                className="mt-1 w-full rounded-xl border border-line px-3 py-2.5"
                placeholder="05xx xxx xx xx"
                value={telefon}
                onChange={(e) => setTelefon(e.target.value)}
              />
            </label>
            <label className="mt-3 flex cursor-pointer items-start gap-2 text-xs leading-snug">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4"
                checked={kvkk}
                onChange={(e) => setKvkk(e.target.checked)}
              />
              <span>
                {kvkkMetin
                  ? kvkkMetin.slice(0, 280) + (kvkkMetin.length > 280 ? "…" : "")
                  : "Kişisel verilerimin sadakat programı kapsamında işlenmesini kabul ediyorum."}
              </span>
            </label>
            {hata ? <p className="mt-2 text-sm text-red-700">{hata}</p> : null}
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                className="flex-1 rounded-full border border-line py-2.5 text-sm font-semibold"
                onClick={() => setAcik(false)}
              >
                Kapat
              </button>
              <button
                type="button"
                disabled={yukleniyor || !kvkk}
                className="flex-1 rounded-full bg-brand py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                onClick={() => void kaydet()}
              >
                {yukleniyor ? "…" : "Kaydet"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

export function sadakatTelefonOku(slug: string): string | null {
  try {
    return localStorage.getItem(STORAGE_ONEK + slug);
  } catch {
    return null;
  }
}