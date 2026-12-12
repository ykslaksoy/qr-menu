"use client";

import { useEffect, useMemo, useState } from "react";
import { SalonPlaniTuval } from "@/components/SalonPlaniTuval";
import { useIsletme } from "@/lib/useIsletme";
import {
  masalariSalonGosterim,
  rotasyonNorm,
  salonBolgelerSirali,
  salonPlaniKaliciYap,
  salonPlaniAl,
  yeniSabitOge,
  type MasaSalonYerlesim,
  type MasaSekil,
  type SalonPlaniAyar,
  type SalonSabitOge,
} from "@/lib/salon-plani";
import type { Masa } from "@/lib/store";

export default function PanelSalonPlaniPage() {
  const { isletme, kaydet } = useIsletme();
  const [bolgeId, setBolgeId] = useState("ic-salon");
  const [seciliId, setSeciliId] = useState<string | null>(null);
  const [mesaj, setMesaj] = useState<string | null>(null);
  const [taslakMasalar, setTaslakMasalar] = useState<Masa[]>([]);
  const [taslakPlan, setTaslakPlan] = useState<SalonPlaniAyar | null>(null);
  const [kirli, setKirli] = useState(false);

  useEffect(() => {
    if (!isletme) return;
    setTaslakMasalar(isletme.masalar);
    setTaslakPlan(salonPlaniAl(isletme));
    setKirli(false);
  }, [isletme]);

  const plan = taslakPlan ?? (isletme ? salonPlaniAl(isletme) : null);
  const bolgeler = useMemo(() => (plan ? salonBolgelerSirali(plan) : []), [plan]);

  const masalarGosterim = useMemo(() => {
    if (!plan) return [];
    const fakeIsletme = { ...isletme!, masalar: taslakMasalar, salonPlani: plan };
    return masalariSalonGosterim(fakeIsletme, bolgeId).masalar;
  }, [isletme, taslakMasalar, plan, bolgeId]);

  const seciliMasa = masalarGosterim.find((m) => m.id === seciliId) ?? null;

  function onMasaKonum(masaId: string, salon: MasaSalonYerlesim) {
    setTaslakMasalar((onceki) => onceki.map((m) => (m.id === masaId ? { ...m, salon } : m)));
    setTaslakPlan((p) => (p ? { ...p, duzenlendi: true } : p));
    setKirli(true);
  }

  function onSabitKonum(oge: SalonSabitOge) {
    setTaslakPlan((p) =>
      p
        ? {
            ...p,
            sabitOgeler: p.sabitOgeler.map((s) => (s.id === oge.id ? oge : s)),
            duzenlendi: true,
          }
        : p,
    );
    setKirli(true);
  }

  function masaOzellikPatch(p: Partial<MasaSalonYerlesim>) {
    if (!seciliMasa?.salon) return;
    const salon = { ...seciliMasa.salon, ...p, bolgeId };
    onMasaKonum(seciliMasa.id, salon);
  }

  function sabitEkle(tur: "bar" | "kapi" | "tezgah") {
    if (!plan) return;
    const oge = yeniSabitOge(bolgeId, tur);
    setTaslakPlan({ ...plan, sabitOgeler: [...plan.sabitOgeler, oge], duzenlendi: true });
    setKirli(true);
  }

  function bolgeAta(masaId: string, yeniBolge: string) {
    const masa = taslakMasalar.find((m) => m.id === masaId);
    const salon = masa?.salon ?? masalarGosterim.find((m) => m.id === masaId)?.salon;
    if (!salon) return;
    onMasaKonum(masaId, { ...salon, bolgeId: yeniBolge });
  }

  function kaydetTikla() {
    if (!isletme || !plan) return;
    const kalici = salonPlaniKaliciYap(isletme, taslakMasalar, plan);
    kaydet({ ...isletme, masalar: kalici.masalar, salonPlani: kalici.salonPlani });
    setKirli(false);
    setMesaj("Salon planı kaydedildi.");
    setTimeout(() => setMesaj(null), 2500);
  }

  if (!isletme || !plan) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-baslik)] text-3xl font-semibold">Salon planı</h1>
          <p className="mt-1 text-muted">
            Masaları sürükleyip bırakın; şekil ve döndürme seçili masadan. Kaydetmeden garson ekranı değişmez.
          </p>
        </div>
        <button
          type="button"
          disabled={!kirli}
          onClick={kaydetTikla}
          className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
        >
          Kaydet
        </button>
      </div>

      {mesaj ? (
        <p className="rounded-xl bg-brand/10 px-3 py-2 text-sm font-medium text-brand">{mesaj}</p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {bolgeler.map((b) => (
          <button
            key={b.id}
            type="button"
            className={`rounded-full px-4 py-2 text-sm font-semibold ${
              bolgeId === b.id ? "bg-brand text-white" : "border border-line bg-card"
            }`}
            onClick={() => {
              setBolgeId(b.id);
              setSeciliId(null);
            }}
          >
            {b.ad}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        <button type="button" className="rounded-full border border-line px-3 py-1.5" onClick={() => sabitEkle("bar")}>
          + Bar
        </button>
        <button type="button" className="rounded-full border border-line px-3 py-1.5" onClick={() => sabitEkle("kapi")}>
          + Kapı
        </button>
        <button type="button" className="rounded-full border border-line px-3 py-1.5" onClick={() => sabitEkle("tezgah")}>
          + Tezgah
        </button>
      </div>

      <SalonPlaniTuval
        plan={plan}
        bolgeId={bolgeId}
        masalar={masalarGosterim}
        mod="duzenle"
        seciliMasaId={seciliId}
        onSeciliMasa={setSeciliId}
        onMasaKonum={onMasaKonum}
        onSabitKonum={onSabitKonum}
      />

      {seciliMasa ? (
        <section className="rounded-2xl border border-line bg-card p-4 text-sm">
          <h2 className="font-semibold">{seciliMasa.ad}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block">
              Bölge
              <select
                className="mt-1 w-full rounded-lg border border-line px-2 py-2"
                value={seciliMasa.salon?.bolgeId ?? bolgeId}
                onChange={(e) => bolgeAta(seciliMasa.id, e.target.value)}
              >
                {bolgeler.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.ad}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              Şekil
              <select
                className="mt-1 w-full rounded-lg border border-line px-2 py-2"
                value={seciliMasa.salon?.sekil ?? "dikdortgen"}
                onChange={(e) => masaOzellikPatch({ sekil: e.target.value as MasaSekil })}
              >
                <option value="kare">Kare</option>
                <option value="dikdortgen">Dikdörtgen</option>
                <option value="yuvarlak">Yuvarlak</option>
              </select>
            </label>
            <label className="block">
              Genişlik
              <input
                type="number"
                min={48}
                max={240}
                className="mt-1 w-full rounded-lg border border-line px-2 py-1"
                value={seciliMasa.salon?.w ?? 96}
                onChange={(e) => masaOzellikPatch({ w: Number(e.target.value) })}
              />
            </label>
            <label className="block">
              Yükseklik
              <input
                type="number"
                min={48}
                max={200}
                className="mt-1 w-full rounded-lg border border-line px-2 py-1"
                value={seciliMasa.salon?.h ?? 80}
                onChange={(e) => masaOzellikPatch({ h: Number(e.target.value) })}
              />
            </label>
          </div>
          <button
            type="button"
            className="mt-3 rounded-full border border-line px-4 py-2 text-xs font-semibold"
            onClick={() =>
              masaOzellikPatch({
                rotasyon: rotasyonNorm((seciliMasa.salon?.rotasyon ?? 0) + 90),
              })
            }
          >
            90° döndür
          </button>
        </section>
      ) : (
        <p className="text-sm text-muted">Masa taşımak için bir masaya dokunup sürükleyin.</p>
      )}
    </div>
  );
}