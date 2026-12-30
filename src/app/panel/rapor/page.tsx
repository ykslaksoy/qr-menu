"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

function istanbulGunStr(simdi = Date.now()) {
  return new Date(simdi).toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
}

function oncekiGunTarih(gun: string) {
  const onceki = Date.parse(`${gun}T12:00:00+03:00`) - 86_400_000;
  return new Date(onceki).toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
}
import { PlanKilit } from "@/components/PlanKilit";
import { useIsletme } from "@/lib/useIsletme";
import { formatTl } from "@/lib/abonelik";
import { efektifPlanId, ozellikAcikMiIsletme } from "@/lib/plan-kilit";
import { PanelMenuGoruntulenme } from "@/components/PanelMenuGoruntulenme";
import { anlikKampanyaGunSonu } from "@/lib/anlik-kampanya";
import {
  kanalEtiket,
  kanalSirasi,
  masaSirasi,
  odemeSirasi,
  garsonSatisOzeti,
  gunSonuCsv,
  hizliServisGeriAlSayisi,
  iptalSayisi,
  itirazSayisi,
  raporCsv,
  raporSiparisleri,
  saatlikCiro,
  satisOzet,
  siparislerGunAraligi,
  urunSirasi,
  type RaporAralik,
} from "@/lib/satis-analitik";

const ARALIKLAR: { id: RaporAralik; etiket: string }[] = [
  { id: "bugun", etiket: "Bugün" },
  { id: "7g", etiket: "7g" },
  { id: "30g", etiket: "30g" },
  { id: "tumu", etiket: "Tümü" },
];

export default function PanelRaporPage() {
  const { isletme } = useIsletme();
  const [aralik, setAralik] = useState<RaporAralik>("bugun");
  const [gunTarih, setGunTarih] = useState(() => istanbulGunStr());

  const siparisler = useMemo(
    () => (isletme ? raporSiparisleri(isletme, aralik) : []),
    [isletme, aralik],
  );
  const ozet = useMemo(() => satisOzet(siparisler), [siparisler]);
  const urunler = useMemo(() => urunSirasi(siparisler), [siparisler]);
  const masalar = useMemo(() => masaSirasi(siparisler), [siparisler]);
  const kanallar = useMemo(() => kanalSirasi(siparisler), [siparisler]);
  const odemeler = useMemo(() => odemeSirasi(siparisler), [siparisler]);
  const saatlik = useMemo(() => saatlikCiro(siparisler), [siparisler]);
  const maxSaat = useMemo(
    () => Math.max(1, ...saatlik.map((b) => b.tutar)),
    [saatlik],
  );

  const gunSiparisler = useMemo(
    () => (isletme ? siparislerGunAraligi(isletme, gunTarih) : []),
    [isletme, gunTarih],
  );
  const gunSiparisOzeti = useMemo(
    () => gunSiparisler.filter((s) => !s.tur || s.tur === "siparis"),
    [gunSiparisler],
  );
  const gunOzet = useMemo(() => satisOzet(gunSiparisOzeti), [gunSiparisOzeti]);
  const gunGarsonlar = useMemo(() => garsonSatisOzeti(gunSiparisOzeti), [gunSiparisOzeti]);
  const gunKampanyalar = useMemo(
    () => (isletme ? anlikKampanyaGunSonu(isletme, gunSiparisOzeti) : []),
    [isletme, gunSiparisOzeti],
  );
  const oncekiGun = useMemo(() => oncekiGunTarih(gunTarih), [gunTarih]);
  const oncekiGunSiparisler = useMemo(
    () =>
      isletme
        ? siparislerGunAraligi(isletme, oncekiGun).filter((s) => !s.tur || s.tur === "siparis")
        : [],
    [isletme, oncekiGun],
  );
  const oncekiGunOzet = useMemo(() => satisOzet(oncekiGunSiparisler), [oncekiGunSiparisler]);
  const gunBos = gunOzet.ciro <= 0 && gunOzet.odendi === 0 && gunSiparisOzeti.length === 0;
  const gunBosMesaj =
    gunTarih === istanbulGunStr()
      ? "Bugün henüz satış yok."
      : "Bu gün için satış kaydı yok.";

  if (!isletme) return null;

  if (!ozellikAcikMiIsletme(isletme, "analitik")) {
    return (
      <PlanKilit
        ozellik="analitik"
        mevcutPlan={efektifPlanId(isletme)}
        baslik="Raporlar kilitli"
        tamSayfa
      />
    );
  }

  function gunSonuIndir() {
    if (!isletme) return;
    const csv = gunSonuCsv(isletme, gunTarih, gunSiparisler, gunOzet);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gun-sonu-${gunTarih}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function csvIndir() {
    const csv = raporCsv(siparisler);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sofra-rapor-${aralik}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-[family-name:var(--font-baslik)] text-3xl font-semibold">Raporlar</h1>
          <p className="mt-1 text-muted">Satış özeti, ürün ve kanal dağılımı.</p>
        </div>
        <button
          type="button"
          onClick={csvIndir}
          className="rounded-full border border-line bg-card px-4 py-2 text-sm font-medium hover:border-brand/40"
        >
          CSV indir
        </button>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {ARALIKLAR.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => setAralik(a.id)}
            className={`rounded-full px-3 py-1.5 text-sm ${
              aralik === a.id
                ? "bg-brand text-white"
                : "border border-line bg-card text-foreground/80 hover:bg-line/60"
            }`}
          >
            {a.etiket}
          </button>
        ))}
      </div>

      <section className="mt-8 rounded-2xl border border-line bg-card p-4 sm:p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-3">
          <div className="min-w-0">
            <h2 className="font-semibold">Gün sonu (İstanbul)</h2>
            <p className="mt-0.5 hidden text-xs text-muted sm:mt-1 sm:block">
              Seçilen takvim günü için özet ve garson performansı.
            </p>
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <input
              type="date"
              value={gunTarih}
              onChange={(e) => setGunTarih(e.target.value || istanbulGunStr())}
              className="min-h-9 min-w-0 flex-1 rounded-xl border border-line px-2.5 py-1.5 text-sm sm:flex-none sm:rounded-full sm:px-3"
            />
            <button
              type="button"
              onClick={gunSonuIndir}
              className="shrink-0 rounded-xl border border-line bg-card px-3 py-1.5 text-xs font-medium hover:border-brand/40 sm:rounded-full sm:px-4 sm:text-sm"
            >
              CSV
            </button>
          </div>
        </div>

        <GunSonuCiroKarti
          ciro={gunOzet.ciro}
          oncekiCiro={oncekiGunOzet.ciro}
          oncekiGun={oncekiGun}
        />

        {gunBos ? (
          <h3 className="rounded-xl border border-dashed border-line/90 bg-[#faf8f5]/80 px-4 py-6 text-center text-sm text-muted">
            {gunBosMesaj}
          </h3>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2 lg:mt-4 lg:grid-cols-5 lg:gap-3">
            <GunSonuMetrik ikon="✓" etiket="Ödenen adisyon" deger={String(gunOzet.odendi)} />
            <GunSonuMetrik ikon="✕" etiket="İptal" deger={String(iptalSayisi(gunSiparisler))} />
            <GunSonuMetrik
              ikon="↩"
              etiket="Hızlı servis geri al"
              deger={String(hizliServisGeriAlSayisi(gunSiparisler))}
            />
            <GunSonuMetrik ikon="!" etiket="İtiraz kalemi" deger={String(itirazSayisi(gunSiparisler))} />
            <GunSonuMetrik ikon="◷" etiket="Açık (gün)" deger={String(gunOzet.acik)} />
          </div>
        )}

        <div className="mt-6 border-t border-line/60 pt-4">
          <h3 className="text-sm font-semibold">Garson performansı</h3>
          {gunGarsonlar.length > 0 ? (
            <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-1 lg:gap-0 lg:space-y-0">
              {gunGarsonlar.slice(0, 8).map((g) => (
                <li
                  key={g.ad}
                  className="rounded-xl border border-line/70 bg-[#faf8f5]/50 p-3 lg:rounded-none lg:border-0 lg:border-b lg:border-line/50 lg:bg-transparent lg:p-0 lg:py-2 lg:last:border-0"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between lg:flex-row">
                    <span className="text-sm font-medium">{g.ad}</span>
                    <div className="grid grid-cols-3 gap-2 text-xs text-muted sm:flex sm:gap-4 sm:text-sm">
                      <span>
                        <span className="text-[10px] uppercase tracking-wide text-muted/80 sm:hidden">Sipariş</span>
                        <span className="block font-medium text-foreground/90">{g.siparis}</span>
                      </span>
                      <span>
                        <span className="text-[10px] uppercase tracking-wide text-muted/80 sm:hidden">Servis</span>
                        <span className="block font-medium text-foreground/90">{g.servis}</span>
                      </span>
                      <span>
                        <span className="text-[10px] uppercase tracking-wide text-muted/80 sm:hidden">Ciro</span>
                        <span className="block font-medium text-foreground/90">{formatTl(g.ciro)}</span>
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 rounded-xl border border-dashed border-line/80 px-4 py-5 text-center text-sm text-muted">
              Bu gün için garson kaydı yok.
            </p>
          )}
        </div>
        {gunKampanyalar.length > 0 ? (
          <div className="mt-5 border-t border-line/60 pt-4">
            <h3 className="text-sm font-semibold">Anlık kampanya (bedava verilen)</h3>
            <ul className="mt-2 space-y-1 text-sm">
              {gunKampanyalar.map((k) => (
                <li key={k.kampanyaId} className="flex justify-between gap-2">
                  <span>{k.kampanyaAd}</span>
                  <span className="text-muted">
                    {k.adet} adet · {formatTl(k.deger)} değer
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Kart baslik="Sipariş" deger={String(ozet.siparis)} />
        <Kart baslik="Ödenen" deger={String(ozet.odendi)} />
        <Kart baslik="Açık" deger={String(ozet.acik)} />
        <Kart baslik="Ciro" deger={formatTl(ozet.ciro)} />
        <Kart baslik="Ort. adisyon" deger={formatTl(ozet.ortAdisyon)} />
      </div>

      <section className="mt-8 rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold">Son 24s dağılım</h2>
        <p className="mt-1 text-xs text-muted">Ödenen siparişlerin saatlik ciro çubukları</p>
        <div className="mt-4 flex h-36 items-end gap-1">
          {saatlik.map((b) => (
            <div key={b.saat} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1">
              <div
                className="w-full max-w-[14px] rounded-t bg-brand/80"
                style={{
                  height: `${Math.max(b.tutar > 0 ? 8 : 2, Math.round((b.tutar / maxSaat) * 100))}%`,
                }}
                title={`${b.saat}. dilim · ${formatTl(b.tutar)} · ${b.adet} sipariş`}
              />
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between text-[10px] text-muted">
          <span>−24s</span>
          <span>şimdi</span>
        </div>
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-card p-5">
          <h2 className="font-semibold">En çok satanlar</h2>
          {urunler.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Henüz veri yok.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {urunler.map((u) => (
                <li
                  key={u.ad}
                  className="flex justify-between gap-2 border-b border-line/60 py-2 last:border-0"
                >
                  <span className="truncate">{u.ad}</span>
                  <span className="shrink-0 text-muted">
                    {u.adet} · {formatTl(u.tutar)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-line bg-card p-5">
          <h2 className="font-semibold">Masa ısı</h2>
          {masalar.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Henüz veri yok.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {masalar.map((m) => (
                <li
                  key={m.ad}
                  className="flex justify-between gap-2 border-b border-line/60 py-2 last:border-0"
                >
                  <span>{m.ad}</span>
                  <span className="text-muted">
                    {m.adet} sipariş · {formatTl(m.tutar)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-line bg-card p-5">
          <h2 className="font-semibold">Kanal dağılımı</h2>
          {kanallar.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Henüz veri yok.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {kanallar.map((k) => (
                <li
                  key={k.kanal}
                  className="flex justify-between gap-2 border-b border-line/60 py-2 last:border-0"
                >
                  <span>{kanalEtiket(k.kanal)}</span>
                  <span className="text-muted">
                    {k.adet} · {formatTl(k.tutar)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-line bg-card p-5">
          <h2 className="font-semibold">Ödeme dağılımı</h2>
          {odemeler.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Henüz veri yok.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {odemeler.map((o) => (
                <li
                  key={o.kanal}
                  className="flex justify-between gap-2 border-b border-line/60 py-2 last:border-0"
                >
                  <span>{kanalEtiket(o.kanal)}</span>
                  <span className="text-muted">{formatTl(o.tutar)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <PanelMenuGoruntulenme isletme={isletme} />

      <p className="mt-6 text-sm">
        <Link href="/panel" className="text-brand underline">
          ← Özet
        </Link>
      </p>
    </div>
  );
}

function Kart({ baslik, deger }: { baslik: string; deger: string }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-4">
      <p className="text-xs uppercase tracking-wide text-muted">{baslik}</p>
      <p className="mt-2 text-xl font-semibold">{deger}</p>
    </div>
  );
}

function GunSonuCiroKarti({
  ciro,
  oncekiCiro,
  oncekiGun,
}: {
  ciro: number;
  oncekiCiro: number;
  oncekiGun: string;
}) {
  const fark = ciro - oncekiCiro;
  const yuzde =
    oncekiCiro > 0 ? Math.round((fark / oncekiCiro) * 100) : ciro > 0 && oncekiCiro === 0 ? 100 : null;
  const artis = fark >= 0;

  return (
    <div className="mt-3 rounded-2xl border border-brand/25 bg-gradient-to-br from-brand/10 via-card to-[#faf8f5] p-4 lg:mt-4 lg:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-dark/80">Ciro</p>
          <p className="mt-1 font-[family-name:var(--font-baslik)] text-3xl font-semibold text-brand-dark sm:text-4xl">
            {formatTl(ciro)}
          </p>
        </div>
        {oncekiCiro > 0 || ciro > 0 ? (
          <div className="text-right text-xs text-muted">
            {yuzde !== null ? (
              <p
                className={`inline-flex rounded-full px-2 py-0.5 font-semibold ${
                  artis ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
                }`}
              >
                {artis && fark > 0 ? "+" : ""}
                {yuzde}% önceki güne göre
              </p>
            ) : (
              <p className="text-muted">Önceki gün ({oncekiGun}) cirosu yok</p>
            )}
            <p className="mt-1 hidden sm:block">
              Önceki gün: <span className="font-medium text-foreground/90">{formatTl(oncekiCiro)}</span>
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function GunSonuMetrik({
  ikon,
  etiket,
  deger,
}: {
  ikon: string;
  etiket: string;
  deger: string;
}) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-line/80 bg-card px-2.5 py-2.5 lg:rounded-2xl lg:p-4 lg:flex-col lg:items-start">
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-line/40 text-sm font-semibold text-brand-dark lg:h-9 lg:w-9"
        aria-hidden
      >
        {ikon}
      </span>
      <div className="min-w-0 flex-1 lg:flex-none">
        <p className="text-[10px] font-medium uppercase leading-tight tracking-wide text-muted lg:text-xs">
          {etiket}
        </p>
        <p className="mt-0.5 text-lg font-semibold leading-none lg:mt-2 lg:text-xl">{deger}</p>
      </div>
    </div>
  );
}
