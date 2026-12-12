"use client";

import { useCallback, useEffect, useState } from "react";
import { GarsonAnlikKampanya } from "@/components/GarsonAnlikKampanya";
import { useIsletme } from "@/lib/useIsletme";

type PushMeta = {
  aboneSayisi: number;
  gunlukKalan?: number;
  yapilandirildi: boolean;
};

export default function PanelAnlikKampanyaPage() {
  const { isletme } = useIsletme();
  const [push, setPush] = useState<PushMeta | null>(null);

  const yukle = useCallback(async () => {
    if (!isletme) return;
    const r = await fetch(`/api/m/${isletme.slug}/anlik-kampanya`);
    if (!r.ok) return;
    const veri = (await r.json()) as { push: PushMeta };
    setPush(veri.push);
  }, [isletme]);

  useEffect(() => {
    void yukle();
    const t = setInterval(() => void yukle(), 12_000);
    return () => clearInterval(t);
  }, [yukle]);

  if (!isletme) return null;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-[family-name:var(--font-baslik)] text-3xl font-semibold">Anlık kampanya</h1>
        <p className="mt-1 text-muted">
          Flash promosyon — sadakattan bağımsız, tüm müşterilere. Push aboneleri ve günlük push limiti
          aşağıda.
        </p>
      </div>

      {push ? (
        <section className="rounded-2xl border border-line bg-card p-5 text-sm">
          <p>
            <span className="font-semibold">Push aboneleri:</span> {push.aboneSayisi}
          </p>
          <p className="mt-1">
            <span className="font-semibold">Bugün kalan push:</span>{" "}
            {push.gunlukKalan ?? "—"} / 3
          </p>
          <p className="mt-1 text-muted">
            {push.yapilandirildi
              ? "VAPID anahtarları tanımlı."
              : "Push için sunucuda VAPID_PUBLIC_KEY ve VAPID_PRIVATE_KEY tanımlayın (.env.example)."}
          </p>
        </section>
      ) : null}

      <GarsonAnlikKampanya isletme={isletme} />
    </div>
  );
}