import {
  MOD_ACIKLAMA,
  MOD_ANA_YOL,
  MOD_ETIKET,
  MOD_OZELLIK_ETIKET,
  MOD_OZELLIKLER,
  MOD_SAYFALAR,
  MOD_SECIM_SIRASI,
  type SofraMod,
} from "@/lib/mod";

/** Yalnızca ana yönetici — katlanır teknik özet. */
export function ModTeknikDetaylar({ modlar }: { modlar?: SofraMod[] }) {
  const liste = modlar?.length
    ? MOD_SECIM_SIRASI.filter((m) => modlar.includes(m))
    : MOD_SECIM_SIRASI;

  return (
    <details className="group rounded-2xl border border-line bg-card/80">
      <summary className="cursor-pointer list-none px-5 py-4 font-medium marker:content-none [&::-webkit-details-marker]:hidden">
        <span className="flex items-center justify-between gap-2">
          Teknik ayrıntılar
          <span className="text-sm text-muted transition group-open:rotate-180">▾</span>
        </span>
        <span className="mt-0.5 block text-xs font-normal text-muted">
          Rol adları, sayfa yolları ve yetki listesi (geliştirici / platform).
        </span>
      </summary>
      <div className="space-y-4 border-t border-line/60 px-5 pb-5 pt-4">
        {liste.map((mod) => (
          <article key={mod} className="rounded-xl border border-line/70 bg-[#faf8f5]/40 p-4">
            <h4 className="font-semibold">
              {MOD_ETIKET[mod]}{" "}
              <span className="font-normal text-muted">({MOD_ANA_YOL[mod]})</span>
            </h4>
            <p className="mt-1 text-sm text-muted">{MOD_ACIKLAMA[mod]}</p>
            <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-muted">Sayfalar</p>
            <p className="mt-1 font-mono text-xs text-muted">{MOD_SAYFALAR[mod].join(" · ")}</p>
            <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-muted">Yetkiler</p>
            <ul className="mt-1 list-inside list-disc text-sm text-muted">
              {MOD_OZELLIKLER[mod].map((o) => (
                <li key={o}>{MOD_OZELLIK_ETIKET[o]}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </details>
  );
}