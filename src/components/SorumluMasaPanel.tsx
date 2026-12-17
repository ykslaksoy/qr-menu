"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { salonBolgelerSirali, salonPlaniAl, bolgeMasalar } from "@/lib/salon-plani";
import {
  garsonBasHarfi,
  garsonSorumluMasaSayisi,
  masaSorumluGarsonIdler,
  masaSorumluGuncelle,
  masaTekSorumluAta,
  type GarsonOzet,
} from "@/lib/sorumlu-masa";
import { useIsletme } from "@/lib/useIsletme";
import type { Masa } from "@/lib/store";

type Gorunum = "masalar" | "garsonlar";

export function SorumluMasaPanel() {
  const { isletme, kaydet } = useIsletme();
  const [garsonlar, setGarsonlar] = useState<GarsonOzet[]>([]);
  const [bolgeId, setBolgeId] = useState("ic-salon");
  const [secili, setSecili] = useState<Set<string>>(new Set());
  const [hedefGarson, setHedefGarson] = useState("");
  const [gorunum, setGorunum] = useState<Gorunum>("masalar");
  const [mesaj, setMesaj] = useState<string | null>(null);

  const yukle = useCallback(async () => {
    if (!isletme) return;
    const r = await fetch(`/api/m/${isletme.slug}/garsonlar`);
    if (!r.ok) return;
    const veri = (await r.json()) as { garsonlar: GarsonOzet[] };
    setGarsonlar(veri.garsonlar);
    if (!hedefGarson && veri.garsonlar[0]) setHedefGarson(veri.garsonlar[0].userId);
  }, [isletme, hedefGarson]);

  useEffect(() => {
    void yukle();
  }, [yukle]);

  const plan = useMemo(() => (isletme ? salonPlaniAl(isletme) : null), [isletme]);
  const bolgeler = useMemo(() => (plan ? salonBolgelerSirali(plan) : []), [plan]);

  const bolgeMasalari = useMemo(() => {
    if (!isletme) return [] as Masa[];
    return bolgeMasalar(isletme, bolgeId);
  }, [isletme, bolgeId]);

  const garsonAdMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const g of garsonlar) m.set(g.userId, g.ad);
    return m;
  }, [garsonlar]);

  if (!isletme) return null;

  function toggleMasa(id: string) {
    setSecili((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  function bolgeTumunuSec() {
    setSecili(new Set(bolgeMasalari.map((m) => m.id)));
  }

  function kaydetMasalar(masalar: Masa[]) {
    kaydet({ ...isletme!, masalar });
    setMesaj("Sorumlu garson ataması kaydedildi.");
    setTimeout(() => setMesaj(null), 2500);
  }

  function topluEkle() {
    if (!isletme || !hedefGarson || secili.size === 0) return;
    const son = masaSorumluGuncelle(isletme.masalar, [...secili], hedefGarson, true);
    kaydetMasalar(son);
  }

  function topluKaldir() {
    if (!isletme || !hedefGarson || secili.size === 0) return;
    const son = masaSorumluGuncelle(isletme.masalar, [...secili], hedefGarson, false);
    kaydetMasalar(son);
  }

  function topluTekAta() {
    if (!isletme || !hedefGarson || secili.size === 0) return;
    const son = masaTekSorumluAta(isletme.masalar, [...secili], hedefGarson);
    kaydetMasalar(son);
  }

  function masaGarsonDegis(masaId: string, userId: string) {
    if (!isletme) return;
    const son = masaTekSorumluAta(isletme.masalar, [masaId], userId);
    kaydetMasalar(son);
  }

  return (
    <section className="rounded-2xl border border-line bg-card p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-semibold">Sorumlu garsonlar</h2>
          <p className="mt-1 text-sm text-muted">
            Masaya atanmış garson çağrı ve yeni siparişlerde önce bildirim alır (~60 sn sonra tüm garsonlara).
          </p>
        </div>
        <div className="flex rounded-full border border-line p-0.5 text-xs font-semibold">
          <button
            type="button"
            className={`rounded-full px-3 py-1 ${gorunum === "masalar" ? "bg-brand text-white" : ""}`}
            onClick={() => setGorunum("masalar")}
          >
            Masalar
          </button>
          <button
            type="button"
            className={`rounded-full px-3 py-1 ${gorunum === "garsonlar" ? "bg-brand text-white" : ""}`}
            onClick={() => setGorunum("garsonlar")}
          >
            Garson özeti
          </button>
        </div>
      </div>

      {mesaj ? (
        <p className="mt-3 rounded-xl bg-brand/10 px-3 py-2 text-sm font-medium text-brand">{mesaj}</p>
      ) : null}

      {garsonlar.length === 0 ? (
        <p className="mt-4 text-sm text-muted">
          Garson hesabı yok — Personel bölümünden GARSON rolü ekleyin.
        </p>
      ) : null}

      {gorunum === "garsonlar" ? (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {garsonlar.map((g) => {
            const sayi = garsonSorumluMasaSayisi(isletme, g.userId);
            const masalar = isletme.masalar.filter((m) => masaSorumluGarsonIdler(m).includes(g.userId));
            return (
              <li key={g.userId} className="rounded-xl border border-line/80 p-4">
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-stone-800 text-xs font-bold text-white">
                    {garsonBasHarfi(g.ad)}
                  </span>
                  <div>
                    <p className="font-semibold">{g.ad}</p>
                    <p className="text-xs text-muted">{g.email}</p>
                  </div>
                  <span className="ml-auto rounded-full bg-brand/15 px-2.5 py-0.5 text-sm font-bold text-brand">
                    {sayi}
                  </span>
                </div>
                <p className="mt-2 text-xs text-muted">
                  {masalar.length
                    ? masalar.map((m) => m.ad).join(", ")
                    : "Henüz masa atanmadı"}
                </p>
              </li>
            );
          })}
        </ul>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap gap-2">
            {bolgeler.map((b) => (
              <button
                key={b.id}
                type="button"
                className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                  bolgeId === b.id ? "bg-stone-800 text-white" : "border border-line"
                }`}
                onClick={() => setBolgeId(b.id)}
              >
                {b.ad}
              </button>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-end gap-2 rounded-xl border border-line/80 bg-[#faf8f5] p-3 text-sm">
            <label className="block min-w-[10rem] flex-1">
              <span className="text-xs font-semibold text-muted">Toplu atama garsonu</span>
              <select
                className="mt-1 w-full rounded-lg border border-line px-2 py-2"
                value={hedefGarson}
                onChange={(e) => setHedefGarson(e.target.value)}
              >
                {garsonlar.map((g) => (
                  <option key={g.userId} value={g.userId}>
                    {g.ad}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="rounded-full border border-line px-3 py-2 text-xs font-semibold" onClick={bolgeTumunuSec}>
              {bolgeler.find((b) => b.id === bolgeId)?.ad} — tümünü seç
            </button>
            <button type="button" className="rounded-full bg-brand px-3 py-2 text-xs font-semibold text-white" onClick={topluTekAta} disabled={!secili.size}>
              Seçililere ata
            </button>
            <button type="button" className="rounded-full border border-line px-3 py-2 text-xs font-semibold" onClick={topluEkle} disabled={!secili.size}>
              + Ekle
            </button>
            <button type="button" className="rounded-full border border-line px-3 py-2 text-xs font-semibold" onClick={topluKaldir} disabled={!secili.size}>
              Kaldır
            </button>
          </div>

          <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {bolgeMasalari.map((m) => {
              const seciliMi = secili.has(m.id);
              const sorumlular = masaSorumluGarsonIdler(m);
              return (
                <li
                  key={m.id}
                  className={`rounded-xl border p-3 ${seciliMi ? "border-brand ring-1 ring-brand" : "border-line/80"}`}
                >
                  <div className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      checked={seciliMi}
                      onChange={() => toggleMasa(m.id)}
                      className="mt-1"
                      aria-label={`${m.ad} seç`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{m.ad}</p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {sorumlular.length ? (
                          sorumlular.map((uid) => (
                            <span
                              key={uid}
                              className="rounded-full bg-stone-200 px-2 py-0.5 text-[10px] font-bold uppercase"
                              title={garsonAdMap.get(uid) ?? uid}
                            >
                              {garsonBasHarfi(garsonAdMap.get(uid) ?? "?")}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-muted">Atanmamış</span>
                        )}
                      </div>
                      <label className="mt-2 block text-[11px] text-muted">
                        Sorumlu
                        <select
                          className="mt-0.5 w-full rounded-lg border border-line px-2 py-1.5 text-xs"
                          value={sorumlular[0] ?? ""}
                          onChange={(e) => masaGarsonDegis(m.id, e.target.value)}
                        >
                          <option value="">— Atanmamış —</option>
                          {garsonlar.map((g) => (
                            <option key={g.userId} value={g.userId}>
                              {g.ad}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}