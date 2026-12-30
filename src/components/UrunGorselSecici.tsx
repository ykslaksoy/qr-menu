"use client";

import { useRef, useState } from "react";
import { urunGorselleriniGetir, type UrunGorsel } from "@sofra/tema";
import { BaglantiUyari } from "@/components/BaglantiUyari";
import { gorselYukle } from "@/lib/gorsel";
import { hazirGorselKategoriEmoji } from "@/lib/hazir-gorsel-yedek";
import { useIsletme } from "@/lib/useIsletme";

type Props = {
  gorselUrl: string | null;
  onSec: (
    gorselUrl: string | null,
    kaynak: "hazir" | "yukleme" | null,
    gorselUrlBaski?: string | null,
  ) => void;
  urunAdi?: string;
};

function HazirGorselKutu({
  g,
  secili,
  onClick,
}: {
  g: UrunGorsel;
  secili: boolean;
  onClick: () => void;
}) {
  const [bozuk, setBozuk] = useState(false);
  const emoji = hazirGorselKategoriEmoji(g.kategori);

  return (
    <button
      type="button"
      title={g.ad}
      onClick={onClick}
      className={`flex flex-col overflow-hidden rounded-2xl border bg-gradient-to-b from-card to-[#faf8f5] shadow-sm transition hover:shadow-md ${
        secili ? "border-brand ring-2 ring-brand/25" : "border-line/80 hover:border-brand/35"
      }`}
    >
      <div className="relative aspect-square w-full p-2">
        {bozuk ? (
          <div
            className="flex h-full w-full flex-col items-center justify-center rounded-xl bg-[#f3efe6] text-center"
            aria-hidden
          >
            <span className="text-2xl leading-none">{emoji}</span>
            <span className="mt-1 line-clamp-2 px-1 text-[9px] font-medium leading-tight text-foreground/80">
              {g.ad}
            </span>
          </div>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={g.yol}
            alt={g.ad}
            className="h-full w-full rounded-xl object-contain"
            loading="lazy"
            onError={() => setBozuk(true)}
          />
        )}
      </div>
      <span className="border-t border-line/60 px-1.5 py-1.5 text-center text-[10px] font-medium leading-tight text-muted">
        {g.ad}
      </span>
    </button>
  );
}

export function UrunGorselSecici({ gorselUrl, onSec, urunAdi }: Props) {
  const { platformAdmin } = useIsletme();
  const inputRef = useRef<HTMLInputElement>(null);
  const [hata, setHata] = useState("");
  const [yukleniyor, setYukleniyor] = useState(false);
  const liste = urunGorselleriniGetir();

  async function dosyaSec(e: React.ChangeEvent<HTMLInputElement>) {
    const dosya = e.target.files?.[0];
    e.target.value = "";
    if (!dosya) return;
    setYukleniyor(true);
    setHata("");
    try {
      const { ekran, baski } = await gorselYukle(dosya);
      onSec(ekran, "yukleme", baski);
    } catch (err) {
      setHata(err instanceof Error ? err.message : "Yükleme başarısız");
    } finally {
      setYukleniyor(false);
    }
  }

  return (
    <div className="space-y-4 sm:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">Ürün görseli</p>
        {platformAdmin ? (
          <BaglantiUyari konu="Kalıcı görsel depolama (Vercel Blob)" />
        ) : null}
        <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:justify-end">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={yukleniyor}
            className="rounded-full border border-line bg-card px-3 py-1.5 text-xs font-medium hover:border-brand/40 disabled:opacity-50"
          >
            {yukleniyor ? "Yükleniyor…" : "Kendi görselimi yükle"}
          </button>
          {gorselUrl ? (
            <button
              type="button"
              onClick={() => onSec(null, null, null)}
              className="rounded-full border border-line px-3 py-1.5 text-xs text-muted hover:border-brand/40"
            >
              Görseli kaldır
            </button>
          ) : null}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={dosyaSec}
        />
      </div>

      {gorselUrl ? (
        <div className="flex items-center gap-3 rounded-xl border border-line/80 bg-card p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={gorselUrl}
            alt={urunAdi || "Ürün"}
            className="h-16 w-16 shrink-0 rounded-xl border border-line object-cover"
            width={64}
            height={64}
          />
          <p className="text-xs text-muted">
            {gorselUrl.startsWith("data:")
              ? "Ekran sürümü (72 dpi) — baskı PDF'de 300 dpi kullanılır"
              : "Hazır Sofra görseli — baskıda vektörden 300 dpi üretilir"}
          </p>
        </div>
      ) : (
        <p className="text-xs text-muted">Görselsiz veya aşağıdaki hazır görsellerden seçin</p>
      )}

      <div className="max-h-[min(52vh,420px)] overflow-y-auto rounded-2xl border border-line/70 bg-[#faf8f5]/60 p-3">
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
          {liste.map((g) => (
            <HazirGorselKutu
              key={g.id}
              g={g}
              secili={gorselUrl === g.yol}
              onClick={() => onSec(g.yol, "hazir", null)}
            />
          ))}
        </div>
      </div>
      {hata ? <p className="text-xs text-red-700">{hata}</p> : null}
    </div>
  );
}