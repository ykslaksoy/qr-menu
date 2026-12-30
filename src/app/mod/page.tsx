"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ModTeknikDetaylar } from "@/components/ModKatalog";
import {
  MOD_ANA_YOL,
  MOD_ETIKET,
  MOD_SECIM_BASLIK,
  MOD_SECIM_OZET,
  MOD_SECIM_SIRASI,
  type SofraMod,
} from "@/lib/mod";
import { useIsletme } from "@/lib/useIsletme";

const MOD_IKON: Record<SofraMod, string> = {
  platform: "🏢",
  zincir: "🗺️",
  yonetici: "📋",
  garson: "🎤",
  mutfak: "👨‍🍳",
};

function secenekleriSirala(liste: SofraMod[]): SofraMod[] {
  const set = new Set(liste);
  return MOD_SECIM_SIRASI.filter((m) => set.has(m));
}

export default function ModSecPage() {
  const router = useRouter();
  const { hazir, oturumlu, mod, modSecenekleri, isletme, platformAdmin } = useIsletme();
  const [yukleniyor, setYukleniyor] = useState<SofraMod | null>(null);

  useEffect(() => {
    if (hazir && !oturumlu) {
      router.replace("/giris?sonra=/mod");
    }
  }, [hazir, oturumlu, router]);

  async function modSec(hedef: SofraMod) {
    setYukleniyor(hedef);
    const yanit = await fetch("/api/auth", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mod", mod: hedef }),
    });
    const veri = await yanit.json();
    setYukleniyor(null);
    if (yanit.ok) {
      router.push(veri.yonlendir ?? MOD_ANA_YOL[hedef]);
    }
  }

  const secenekler = useMemo(() => {
    const ham = modSecenekleri.length ? modSecenekleri : mod ? [mod] : [];
    return secenekleriSirala(ham);
  }, [modSecenekleri, mod]);

  if (!hazir || !oturumlu) {
    return (
      <div className="sofra-mesh flex min-h-full items-center justify-center p-8">
        <p className="text-muted">Yükleniyor…</p>
      </div>
    );
  }

  return (
    <div className="sofra-mesh min-h-full">
      <main className="mx-auto max-w-3xl px-4 py-10 sm:py-16">
        <h1 className="font-[family-name:var(--font-baslik)] text-3xl font-semibold">Hangi ekrana geçmek istersiniz?</h1>
        <p className="mt-2 text-muted">
          {isletme ? `${isletme.kafeAdi} — ` : ""}
          Size tanımlı rollerden birini seçin; yalnızca o iş için gerekli sayfalar açılır.
        </p>
        {mod ? (
          <p className="mt-2 text-sm">
            Şu an: <span className="font-medium text-brand-dark">{MOD_SECIM_BASLIK[mod]}</span>
            <span className="text-muted"> ({MOD_ETIKET[mod]})</span>
          </p>
        ) : null}

        <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:gap-4">
          {secenekler.map((m) => {
            const aktif = mod === m;
            const busy = yukleniyor === m;
            return (
              <li key={m} className={secenekler.length === 1 ? "sm:col-span-2" : undefined}>
                <button
                  type="button"
                  disabled={yukleniyor !== null}
                  onClick={() => modSec(m)}
                  className={`group flex w-full items-center gap-4 rounded-2xl border bg-card p-5 text-left shadow-sm transition hover:border-brand/45 hover:shadow-md active:scale-[0.99] disabled:opacity-60 ${
                    aktif ? "border-brand ring-2 ring-brand/20" : "border-line"
                  }`}
                >
                  <span
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#faf8f5] text-3xl"
                    aria-hidden
                  >
                    {MOD_IKON[m]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="text-lg font-semibold">{MOD_SECIM_BASLIK[m]}</span>
                      {aktif ? (
                        <span className="rounded-full bg-brand/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-dark">
                          Aktif
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-1 block text-sm leading-snug text-muted">{MOD_SECIM_OZET[m]}</span>
                  </span>
                  <span className="shrink-0 text-muted transition group-hover:text-brand" aria-hidden>
                    {busy ? "…" : "→"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {secenekler.length === 0 ? (
          <p className="mt-8 rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
            Bu hesap için tanımlı ekran yok. Yöneticinizle iletişime geçin.
          </p>
        ) : null}

        {platformAdmin ? (
          <div className="mt-10">
            <ModTeknikDetaylar modlar={secenekler} />
          </div>
        ) : null}
      </main>
    </div>
  );
}