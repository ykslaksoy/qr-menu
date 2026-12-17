"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { formatTl } from "@/lib/abonelik";
import { cagriEtiket, dakikaOnce } from "@/lib/garson-istasyon";
import {
  masaDurumHaritasi,
  masaHaritaDurumEtiket,
  masaHaritaSinif,
  type MasaHaritaSatir,
} from "@/lib/masa-harita";
import { garsonBasHarfi } from "@/lib/sorumlu-masa";
import type { Isletme, Masa } from "@/lib/store";

type Props = {
  isletme: Isletme;
  simdi?: number;
  satirlar?: MasaHaritaSatir[];
  href?: (masaId: string) => string;
  altIcerik?: (satir: MasaHaritaSatir) => ReactNode;
  garsonAdMap?: Map<string, string>;
  vurguMasaIdler?: Set<string>;
  className?: string;
};

function SorumluRozetler({ masa, garsonAdMap }: { masa: Masa; garsonAdMap?: Map<string, string> }) {
  const ids = masa.sorumluGarsonIdler ?? [];
  if (!ids.length) return null;
  return (
    <div className="flex flex-wrap gap-0.5">
      {ids.map((uid) => (
        <span
          key={uid}
          className="rounded-full bg-stone-800/90 px-1.5 py-px text-[9px] font-bold text-white"
          title={garsonAdMap?.get(uid) ?? "Garson"}
        >
          {garsonBasHarfi(garsonAdMap?.get(uid) ?? "?")}
        </span>
      ))}
    </div>
  );
}

export function MasaDurumHaritasi({
  isletme,
  simdi = Date.now(),
  satirlar: satirlarProp,
  href = (id) => `/g/masa/${id}`,
  altIcerik,
  garsonAdMap,
  vurguMasaIdler,
  className = "",
}: Props) {
  const satirlar = satirlarProp ?? masaDurumHaritasi(isletme, simdi);

  if (satirlar.length === 0) {
    return <p className="text-sm text-muted">Masa tanımlı değil.</p>;
  }

  return (
    <div className={`grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 ${className}`}>
      {satirlar.map((s) => {
        const cerceve = masaHaritaSinif(s.durum, s.uzunBekleme);
        const vurgu = vurguMasaIdler?.has(s.masa.id);
        return (
          <div
            key={s.masa.id}
            className={`flex min-h-[7.5rem] flex-col justify-between rounded-3xl border-2 p-3.5 ${cerceve} ${vurgu ? "ring-2 ring-amber-500 ring-offset-1" : ""}`}
          >
            <Link href={href(s.masa.id)} className="min-w-0">
              <div className="flex items-start justify-between gap-1">
                <div className="min-w-0">
                  <p className="font-semibold leading-tight">{s.masa.ad}</p>
                  <SorumluRozetler masa={s.masa} garsonAdMap={garsonAdMap} />
                </div>
                <span className="shrink-0 rounded-full bg-black/5 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted">
                  {s.uzunBekleme ? "Uzun bekleme" : masaHaritaDurumEtiket(s.durum)}
                </span>
              </div>
              {s.cagri ? (
                <p className="mt-1 text-xs font-semibold text-amber-900">{cagriEtiket(s.cagri)}</p>
              ) : null}
              {s.enEski ? (
                <p className="mt-1 text-[11px] text-muted">{dakikaOnce(s.enEski, simdi)}</p>
              ) : (
                <p className="mt-1 text-[11px] text-muted">Boş</p>
              )}
              {s.kalan > 0 ? (
                <p className="mt-1 text-sm font-semibold tabular-nums">{formatTl(s.kalan)}</p>
              ) : null}
            </Link>
            {altIcerik ? <div className="mt-2">{altIcerik(s)}</div> : null}
          </div>
        );
      })}
    </div>
  );
}