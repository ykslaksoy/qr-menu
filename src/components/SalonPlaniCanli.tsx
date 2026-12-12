"use client";

import { useMemo, useState } from "react";
import { masaDurumHaritasi } from "@/lib/masa-harita";
import {
  masalariSalonGosterim,
  salonBolgelerSirali,
  salonPlaniAl,
} from "@/lib/salon-plani";
import { MasaDurumHaritasi } from "@/components/MasaDurumHaritasi";
import { SalonPlaniTuval } from "@/components/SalonPlaniTuval";
import type { Isletme } from "@/lib/store";

type Gorunum = "plan" | "liste";

type Props = {
  isletme: Isletme;
  simdi?: number;
  masaHref?: (masaId: string) => string;
  className?: string;
  varsayilan?: Gorunum;
};

export function SalonPlaniCanli({
  isletme,
  simdi = Date.now(),
  masaHref,
  className = "",
  varsayilan = "plan",
}: Props) {
  const plan = salonPlaniAl(isletme);
  const bolgeler = salonBolgelerSirali(plan);
  const [bolgeId, setBolgeId] = useState(bolgeler[0]?.id ?? "ic-salon");
  const [gorunum, setGorunum] = useState<Gorunum>(varsayilan);

  const haritaMap = useMemo(
    () => new Map(masaDurumHaritasi(isletme, simdi).map((s) => [s.masa.id, s])),
    [isletme, simdi],
  );

  const { masalar, otomatik } = useMemo(
    () => masalariSalonGosterim(isletme, bolgeId),
    [isletme, bolgeId],
  );

  const satirlar = masaDurumHaritasi(isletme, simdi).filter(
    (s) => (s.masa.salon?.bolgeId ?? "ic-salon") === bolgeId,
  );

  return (
    <div className={className}>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-full border border-line bg-card p-0.5 text-xs font-semibold">
          <button
            type="button"
            className={`rounded-full px-3 py-1 ${gorunum === "plan" ? "bg-brand text-white" : ""}`}
            onClick={() => setGorunum("plan")}
          >
            Plan
          </button>
          <button
            type="button"
            className={`rounded-full px-3 py-1 ${gorunum === "liste" ? "bg-brand text-white" : ""}`}
            onClick={() => setGorunum("liste")}
          >
            Liste
          </button>
        </div>
        {bolgeler.length > 1 ? (
          <div className="flex flex-wrap gap-1">
            {bolgeler.map((b) => (
              <button
                key={b.id}
                type="button"
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  bolgeId === b.id ? "bg-stone-800 text-white" : "border border-line bg-card"
                }`}
                onClick={() => setBolgeId(b.id)}
              >
                {b.ad}
              </button>
            ))}
          </div>
        ) : null}
        {otomatik && gorunum === "plan" ? (
          <span className="text-[11px] text-muted">Örnek ızgara — panelden planı düzenleyin</span>
        ) : null}
      </div>

      {gorunum === "liste" ? (
        <MasaDurumHaritasi
          isletme={isletme}
          simdi={simdi}
          satirlar={satirlar.length ? satirlar : undefined}
          href={masaHref}
          className="mt-3"
        />
      ) : (
        <SalonPlaniTuval
          className="mt-3"
          plan={plan}
          bolgeId={bolgeId}
          masalar={masalar}
          haritaMap={haritaMap}
          simdi={simdi}
          masaHref={masaHref}
          mod="goruntule"
        />
      )}
    </div>
  );
}