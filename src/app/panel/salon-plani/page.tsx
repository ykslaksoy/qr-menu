"use client";

import { useEffect, useMemo, useState } from "react";
import { SalonPlaniTuval } from "@/components/SalonPlaniTuval";
import { useIsletme } from "@/lib/useIsletme";
import {
  bolgeMasalar,
  bolgeMasaSayisiUygula,
  masalariSalonGosterim,
  MASA_SEKIL_ETIKET,
  masalaraSalonSekilUygula,
  rotasyonNorm,
  salonBolgelerSirali,
  salonMasaSekli,
  salonPlaniKaliciYap,
  salonPlaniAl,
  yeniSabitOge,
  type MasaSalonYerlesim,
  type MasaSekil,
  type SalonPlaniAyar,
  type SalonSabitOge,
} from "@/lib/salon-plani";
import { masaTekSorumluAta, type GarsonOzet } from "@/lib/sorumlu-masa";
import type { Masa } from "@/lib/store";

export default function PanelSalonPlaniPage() {
  const { isletme, kaydet } = useIsletme();
  const [bolgeId, setBolgeId] = useState("ic-salon");
  const [seciliId, setSeciliId] = useState<string | null>(null);
  const [mesaj, setMesaj] = useState<string | null>(null);
  const [taslakMasalar, setTaslakMasalar] = useState<Masa[]>([]);
  const [taslakPlan, setTaslakPlan] = useState<SalonPlaniAyar | null>(null);
  const [kirli, setKirli] = useState(false);
  const [hedefMasaSayisi, setHedefMasaSayisi] = useState("");
  const [garsonlar, setGarsonlar] = useState<GarsonOzet[]>([]);

  useEffect(() => {
    if (!isletme) return;
    void fetch(`/api/m/${isletme.slug}/garsonlar`)
      .then((r) => r.json())
      .then((v: { garsonlar: GarsonOzet[] }) => setGarsonlar(v.garsonlar ?? []));
  }, [isletme]);

  const bolgeMasaAdedi = useMemo(() => {
    if (!isletme) return 0;
    const fake = { ...isletme, masalar: taslakMasalar };
    return bolgeMasalar(fake, bolgeId).length;
  }, [isletme, taslakMasalar, bolgeId]);

  useEffect(() => {
    setHedefMasaSayisi(String(bolgeMasaAdedi));
  }, [bolgeId, bolgeMasaAdedi]);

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

  function masaSayisiUygula() {
    if (!isletme || !plan) return;
    const hedef = parseInt(hedefMasaSayisi, 10);
    if (!Number.isFinite(hedef) || hedef < 0) {
      setMesaj("Geçerli bir masa sayısı girin.");
      return;
    }
    const mevcut = bolgeMasaAdedi;
    if (hedef < mevcut) {
      const onay = window.confirm(
        `«${bolgeler.find((b) => b.id === bolgeId)?.ad ?? bolgeId}» bölgesinde ${mevcut - hedef} masa silinecek. Açık adisyonu olan masalar atlanır. Devam edilsin mi?`,
      );
      if (!onay) return;
    }
    const sonuc = bolgeMasaSayisiUygula(isletme, taslakMasalar, plan, bolgeId, hedef);
    setTaslakMasalar(sonuc.masalar);
    setTaslakPlan(sonuc.plan);
    setKirli(true);
    const parcalar: string[] = [];
    if (sonuc.eklendi) parcalar.push(`${sonuc.eklendi} masa eklendi`);
    if (sonuc.silindi) parcalar.push(`${sonuc.silindi} masa silindi`);
    if (sonuc.atlanan.length) {
      parcalar.push(
        `atlanan: ${sonuc.atlanan.map((a) => a.ad).join(", ")} (açık adisyon)`,
      );
    }
    setMesaj(parcalar.length ? parcalar.join(" · ") : "Masa sayısı güncellendi (taslak). Kaydetmeyi unutmayın.");
    setHedefMasaSayisi(String(bolgeMasalar({ ...isletme, masalar: sonuc.masalar }, bolgeId).length));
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
            Masaları sürükleyip bırakın; tüm masalar aynı şekilde çizilir. Kaydetmeden garson ekranı değişmez.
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

      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-card p-4">
        <label className="block min-w-[12rem]">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted">Tüm masa şekli</span>
          <select
            className="mt-1 w-full rounded-lg border border-line px-2 py-2 text-sm"
            value={salonMasaSekli(plan)}
            onChange={(e) => {
              const sekil = e.target.value as MasaSekil;
              setTaslakPlan({ ...plan, masaSekli: sekil, duzenlendi: true });
              setTaslakMasalar(masalaraSalonSekilUygula(taslakMasalar, sekil));
              setKirli(true);
            }}
          >
            {(Object.keys(MASA_SEKIL_ETIKET) as MasaSekil[]).map((s) => (
              <option key={s} value={s}>
                {MASA_SEKIL_ETIKET[s]}
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs text-muted">
          Plan düzenleyici, panel ve garson ekranındaki kuşbakışı Plan görünümünde geçerlidir.
        </p>
      </div>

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

      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-card p-4 text-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Masa sayısı (bu bölge)</p>
        <p className="mt-0.5 text-muted">
          Şu an <span className="font-semibold text-ink">{bolgeMasaAdedi}</span> masa
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input
            type="number"
            min={0}
            max={99}
            className="w-24 rounded-lg border border-line px-2 py-1.5 tabular-nums"
            value={hedefMasaSayisi}
            onChange={(e) => setHedefMasaSayisi(e.target.value)}
          />
          <button
            type="button"
            className="rounded-full bg-stone-800 px-4 py-1.5 text-xs font-semibold text-white"
            onClick={masaSayisiUygula}
          >
            Uygula
          </button>
        </div>
        <p className="mt-2 text-[11px] text-muted">
          Artırınca yeni masalar boş ızgaraya eklenir; mevcut konumlar değişmez. Azaltınca en yüksek numaralı masalar
          silinir.
        </p>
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
              Sorumlu garson
              <select
                className="mt-1 w-full rounded-lg border border-line px-2 py-2"
                value={seciliMasa.sorumluGarsonIdler?.[0] ?? ""}
                onChange={(e) => {
                  const son = masaTekSorumluAta(taslakMasalar, [seciliMasa.id], e.target.value);
                  setTaslakMasalar(son);
                  setKirli(true);
                }}
              >
                <option value="">— Atanmamış —</option>
                {garsonlar.map((g) => (
                  <option key={g.userId} value={g.userId}>
                    {g.ad}
                  </option>
                ))}
              </select>
            </label>
            <p className="text-xs text-muted sm:col-span-2">
              Şekil:{" "}
              <span className="font-semibold text-ink">
                {MASA_SEKIL_ETIKET[salonMasaSekli(plan)]}
              </span>{" "}
              (tüm masalar)
            </p>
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