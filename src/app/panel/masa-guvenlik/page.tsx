"use client";

import Link from "next/link";
import { useMemo } from "react";
import { PanelMasaGuvenlikModPanel } from "@/components/PanelMasaGuvenlikModPanel";
import { useIsletme } from "@/lib/useIsletme";
import { masaGuvenlikAl, type TaramaLogKayit } from "@/lib/masa-oturum-client";

function formatZaman(iso: string) {
  try {
    return new Date(iso).toLocaleString("tr-TR");
  } catch {
    return iso;
  }
}

export default function PanelMasaGuvenlikPage() {
  const { isletme, kaydet } = useIsletme();
  const log = useMemo(() => {
    if (!isletme) return [] as TaramaLogKayit[];
    const g = masaGuvenlikAl(isletme);
    return g.taramaLog ?? [];
  }, [isletme]);

  if (!isletme) return null;

  const masalar = isletme.masalar;
  const oturumlar = masaGuvenlikAl(isletme).masalar;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted">
          <Link href="/panel/ayarlar" className="text-brand underline">
            ← Ayarlar
          </Link>
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-baslik)] text-2xl font-semibold sm:text-3xl">
          Masa güvenliği
        </h1>
        <p className="mt-1 text-sm text-muted">
          Sipariş onayı modu ve işletme konumu. Değişiklikler kaydedildiğinde hemen geçerli olur.
        </p>
      </div>

      <PanelMasaGuvenlikModPanel isletme={isletme} onKaydet={(sonraki) => kaydet(sonraki)} />

      <section className="rounded-2xl border border-line bg-card p-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Açık oturumlar</h2>
        {Object.keys(oturumlar).length === 0 ? (
          <p className="mt-2 text-sm text-muted">Şu an kayıtlı açık oturum yok.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line text-sm">
            {Object.entries(oturumlar).map(([masaId, kayit]) => {
              const masa = masalar.find((m) => m.id === masaId);
              return (
                <li key={masaId} className="flex flex-wrap justify-between gap-2 py-2">
                  <span className="font-medium">{masa?.ad ?? masaId}</span>
                  <span className="text-muted">
                    {kayit.durum} · {Object.keys(kayit.cihazlar).length} cihaz
                    {kayit.acilisIso ? ` · ${formatZaman(kayit.acilisIso)}` : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="overflow-x-auto rounded-2xl border border-line bg-card">
        <h2 className="border-b border-line px-4 py-3 text-sm font-semibold">Tarama günlüğü</h2>
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-line bg-black/[0.03] text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-3 py-2">Zaman</th>
              <th className="px-3 py-2">Masa</th>
              <th className="px-3 py-2">Olay</th>
              <th className="px-3 py-2">Cihaz</th>
              <th className="px-3 py-2">Not</th>
            </tr>
          </thead>
          <tbody>
            {log.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-muted">
                  Henüz günlük kaydı yok.
                </td>
              </tr>
            ) : (
              log.map((k) => (
                <tr key={k.id} className="border-b border-line/60">
                  <td className="whitespace-nowrap px-3 py-2">{formatZaman(k.zamanIso)}</td>
                  <td className="px-3 py-2">{k.masaAd ?? k.masaId}</td>
                  <td className="px-3 py-2">{k.olay}</td>
                  <td className="max-w-[8rem] truncate px-3 py-2 font-mono text-xs">{k.cihazId}</td>
                  <td className="px-3 py-2 text-muted">{k.not ?? ""}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}