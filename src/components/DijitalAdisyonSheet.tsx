"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { formatTl } from "@/lib/abonelik";
import { uiMetin, type MenuDil } from "@/lib/menu-dil";
import { masaCihazIdAl } from "@/lib/use-masa-cihaz";

export type TurKalem = {
  kalemId: string;
  ad: string;
  adet: number;
  birimFiyat: number;
  tutar: number;
  secenekOzet?: string;
  itirazAcik?: boolean;
};

export type AdisyonTur = {
  siparisId: string;
  zamanMetin: string;
  ozetSatir?: string | null;
  kaynak: string;
  durumMetin: string;
  musteriDurum: string;
  turToplam: number;
  birikenToplam: number;
  kalemler: TurKalem[];
};

export type DijitalAdisyonVeri = {
  masaId: string;
  masaAd: string;
  bos?: boolean;
  turler: AdisyonTur[];
  araToplam: number;
  kalanToplam: number;
  ozet: { ad: string; adet: number; tutar: number }[];
  bol: {
    cihazPayi: number | null;
    esitKisi2: number;
    esitKisi3: number;
    esitKisi4: number;
  };
  simulasyon?: boolean;
};

export function useDijitalAdisyon(opts: {
  slug: string;
  masaId: string | undefined;
  enabled: boolean;
  garson?: boolean;
  yenileSayac?: number;
}) {
  const cihazId = useMemo(() => (opts.garson ? "" : masaCihazIdAl()), [opts.garson]);
  const [veri, setVeri] = useState<DijitalAdisyonVeri | null>(null);
  const [hata, setHata] = useState("");

  const yukle = useCallback(async () => {
    if (!opts.enabled || !opts.masaId) return;
    setHata("");
    try {
      if (opts.garson) {
        const q = new URLSearchParams({ masaId: opts.masaId, garson: "1" });
        const yanit = await fetch(`/api/m/${opts.slug}/adisyon?${q}`);
        const json = (await yanit.json()) as DijitalAdisyonVeri & { hata?: string };
        if (!yanit.ok) {
          setHata(json.hata ?? "Yüklenemedi");
          setVeri(null);
          return;
        }
        setVeri(json);
        return;
      }
      const q = new URLSearchParams({ masaId: opts.masaId, cihazId });
      const yanit = await fetch(`/api/m/${opts.slug}/adisyon?${q}`);
      const json = (await yanit.json()) as DijitalAdisyonVeri & { hata?: string };
      if (!yanit.ok) {
        setHata(json.hata ?? "Yüklenemedi");
        setVeri(null);
        return;
      }
      setVeri(json);
    } catch {
      setHata("Bağlantı hatası");
    }
  }, [opts.enabled, opts.masaId, opts.slug, opts.garson, cihazId]);

  useEffect(() => {
    void yukle();
    if (!opts.enabled) return;
    const t = setInterval(() => void yukle(), 4000);
    return () => clearInterval(t);
  }, [yukle, opts.enabled, opts.yenileSayac]);

  return { veri, hata, yukle, cihazId, setHata };
}

type CubukProps = {
  turSayisi: number;
  toplam: number;
  onAc: () => void;
  anaRenk: string;
  /** İşletme ayarı: Adisyon, Hesabım, … */
  etiket: string;
  altSatir?: string;
  className?: string;
};

/** Sabit alt çubuk — menü ile aynı ekranda. */
export function DijitalAdisyonCubugu({
  turSayisi,
  toplam,
  onAc,
  anaRenk,
  etiket,
  altSatir,
  className,
}: CubukProps) {
  const metin =
    turSayisi === 0
      ? `${etiket} · ${formatTl(0)}`
      : `${turSayisi} sipariş · ${formatTl(toplam)}`;
  return (
    <button
      type="button"
      onClick={onAc}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/98 px-4 py-3 text-left shadow-[0_-4px_24px_rgba(0,0,0,0.08)] backdrop-blur ${className ?? ""}`}
      style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
    >
      <p className="text-sm font-semibold tabular-nums" style={{ color: anaRenk }}>
        {metin}
      </p>
      <p className="text-xs text-muted">{altSatir ?? `${etiket} · detay için dokunun ↑`}</p>
    </button>
  );
}

const BAHSIS_ORANLARI = [0, 5, 10, 15] as const;

type CekmeceProps = {
  acik: boolean;
  onKapat: () => void;
  slug: string;
  masaId: string;
  masaAd: string;
  anaRenk: string;
  vurguRengi: string;
  dil?: MenuDil;
  veri: DijitalAdisyonVeri | null;
  hata: string;
  cihazId: string;
  onYenile: () => Promise<void>;
  onOdendi?: (toplam: number) => void;
  onHesapIste?: () => void;
  etiket: string;
  ustEk?: ReactNode;
};

export function MusteriAdisyonCekmece({
  acik,
  onKapat,
  slug,
  masaId,
  masaAd,
  anaRenk,
  vurguRengi,
  dil = "tr",
  veri,
  hata,
  cihazId,
  onYenile,
  onOdendi,
  onHesapIste,
  etiket,
  ustEk,
}: CekmeceProps) {
  const [bolMod, setBolMod] = useState<"yok" | "cihaz" | "esit">("yok");
  const [esitKisi, setEsitKisi] = useState(2);
  const [ozetGoster, setOzetGoster] = useState(false);
  const [bahsisOran, setBahsisOran] = useState<(typeof BAHSIS_ORANLARI)[number]>(10);
  const [oduyor, setOduyor] = useState(false);
  const [islemKalem, setIslemKalem] = useState<string | null>(null);
  const [yerelHata, setYerelHata] = useState("");

  useEffect(() => {
    if (!acik) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [acik]);

  const bahsis = useMemo(() => {
    if (!veri || bahsisOran === 0) return 0;
    return Math.round(((veri.kalanToplam * bahsisOran) / 100) * 100) / 100;
  }, [veri, bahsisOran]);

  const payPay = useMemo(() => {
    if (!veri) return 0;
    if (bolMod === "cihaz" && veri.bol.cihazPayi != null) return veri.bol.cihazPayi;
    if (bolMod === "esit") {
      const map: Record<number, number> = {
        2: veri.bol.esitKisi2,
        3: veri.bol.esitKisi3,
        4: veri.bol.esitKisi4,
      };
      return map[esitKisi] ?? veri.kalanToplam / esitKisi;
    }
    return veri.kalanToplam;
  }, [veri, bolMod, esitKisi]);

  const toplamOdeme = payPay + bahsis;
  const tumHata = yerelHata || hata;

  async function birTaneDaha(siparisId: string, kalemId: string) {
    setIslemKalem(kalemId);
    setYerelHata("");
    try {
      const yanit = await fetch(`/api/m/${slug}/adisyon`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          islem: "bir-tane-daha",
          masaId,
          cihazId,
          siparisId,
          kalemId,
        }),
      });
      const json = (await yanit.json()) as { hata?: string };
      if (!yanit.ok) {
        setYerelHata(json.hata ?? "Eklenemedi");
        return;
      }
      await onYenile();
    } finally {
      setIslemKalem(null);
    }
  }

  async function itiraz(siparisId: string, kalemId: string) {
    setIslemKalem(kalemId);
    try {
      const yanit = await fetch(`/api/m/${slug}/adisyon`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ islem: "itiraz", masaId, cihazId, siparisId, kalemId }),
      });
      const json = (await yanit.json()) as { hata?: string };
      if (!yanit.ok) setYerelHata(json.hata ?? "Gönderilemedi");
      else await onYenile();
    } finally {
      setIslemKalem(null);
    }
  }

  async function ode() {
    if (!veri || veri.bos || oduyor) return;
    setOduyor(true);
    setYerelHata("");
    try {
      const yanit = await fetch(`/api/m/${slug}/hesap`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ masaId, bahsis }),
      });
      const json = (await yanit.json()) as { hata?: string; toplam?: number };
      if (!yanit.ok) {
        setYerelHata(json.hata ?? uiMetin("odemeHata", dil));
        return;
      }
      onOdendi?.(json.toplam ?? toplamOdeme);
      onKapat();
    } finally {
      setOduyor(false);
    }
  }

  if (!acik) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/45" role="dialog" aria-modal>
      <button type="button" className="min-h-[10vh] flex-1" aria-label="Kapat" onClick={onKapat} />
      <div className="flex max-h-[88vh] w-full flex-col overflow-hidden rounded-t-3xl bg-card shadow-xl">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <div>
            <p className="text-xs text-muted">{etiket}</p>
            <h2 className="font-semibold">{masaAd}</h2>
          </div>
          <button type="button" onClick={onKapat} className="rounded-full px-3 py-1.5 text-sm font-semibold">
            Kapat
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 pb-6">
          {ustEk}
          {tumHata ? <p className="mb-3 text-sm text-red-600">{tumHata}</p> : null}
          {veri?.bos ? (
            <p className="text-center text-sm text-muted">{uiMetin("hesapBos", dil)}</p>
          ) : null}

          {veri && !veri.bos ? (
            <ul className="space-y-4">
              {veri.turler.map((tur) => (
                <li key={tur.siparisId} className="rounded-2xl border border-line p-3">
                  {tur.ozetSatir ? (
                    <p className="text-sm font-medium">
                      {tur.zamanMetin} · {tur.ozetSatir} · {tur.kaynak} · {tur.durumMetin}
                    </p>
                  ) : null}
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold tabular-nums">{tur.zamanMetin}</span>
                    <span className="text-muted">{tur.kaynak}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-medium ${
                        tur.musteriDurum === "iptal"
                          ? "bg-red-100 text-red-800"
                          : tur.musteriDurum === "servis_edildi"
                            ? "bg-emerald-100 text-emerald-900"
                            : "bg-amber-100 text-amber-950"
                      }`}
                    >
                      {tur.durumMetin}
                    </span>
                  </div>
                  <ul className="mt-2 space-y-2">
                    {tur.kalemler.map((k) => (
                      <li
                        key={k.kalemId}
                        className={`rounded-xl border px-2 py-2 text-sm ${
                          k.itirazAcik ? "border-amber-400 bg-amber-50" : "border-line"
                        }`}
                      >
                        <div className="flex justify-between gap-2">
                          <span>
                            {k.adet}× {k.ad}
                            {k.secenekOzet ? ` · ${k.secenekOzet}` : ""}
                          </span>
                          <span className="tabular-nums font-medium">{formatTl(k.tutar)}</span>
                        </div>
                        <p className="text-[11px] text-muted">Birim {formatTl(k.birimFiyat)}</p>
                        {tur.musteriDurum !== "iptal" ? (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              disabled={islemKalem === k.kalemId}
                              onClick={() => void birTaneDaha(tur.siparisId, k.kalemId)}
                              className="rounded-full border px-2.5 py-1 text-[11px] font-semibold"
                              style={{ borderColor: vurguRengi, color: vurguRengi }}
                            >
                              Bir tane daha
                            </button>
                            {!k.itirazAcik ? (
                              <button
                                type="button"
                                disabled={islemKalem === k.kalemId}
                                onClick={() => void itiraz(tur.siparisId, k.kalemId)}
                                className="rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold text-muted"
                              >
                                Bu ürün bizim değil / hatalı
                              </button>
                            ) : (
                              <span className="text-[11px] font-semibold text-amber-800">
                                Garsona bildirildi
                              </span>
                            )}
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-right text-xs text-muted">
                    Tur {formatTl(tur.turToplam)} · Birikimli {formatTl(tur.birikenToplam)}
                  </p>
                </li>
              ))}
            </ul>
          ) : null}

          {veri && ozetGoster && veri.ozet.length > 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-line p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Ürün özeti</p>
              <ul className="mt-2 space-y-1 text-sm">
                {veri.ozet.map((o) => (
                  <li key={o.ad} className="flex justify-between">
                    <span>
                      {o.adet}× {o.ad}
                    </span>
                    <span>{formatTl(o.tutar)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {veri && !veri.bos ? (
            <footer className="mt-4 space-y-3 border-t border-line pt-4">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold">Toplam</span>
                <span className="text-lg font-semibold tabular-nums">{formatTl(veri.kalanToplam)}</span>
              </div>

              <button
                type="button"
                onClick={() => setOzetGoster((v) => !v)}
                className="text-xs font-semibold underline"
                style={{ color: anaRenk }}
              >
                {ozetGoster ? "Özeti gizle" : "Ürün bazında özet"}
              </button>

              <Section title="Hesabı böl" className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  <BolChip active={bolMod === "yok"} onClick={() => setBolMod("yok")} label="Tamamı" />
                  <BolChip
                    active={bolMod === "cihaz"}
                    onClick={() => setBolMod("cihaz")}
                    label={`Benim payım${veri.bol.cihazPayi != null ? ` · ${formatTl(veri.bol.cihazPayi)}` : ""}`}
                  />
                  <BolChip active={bolMod === "esit"} onClick={() => setBolMod("esit")} label="Eşit böl" />
                </div>
                {bolMod === "esit" ? (
                  <div className="flex gap-2">
                    {[2, 3, 4].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setEsitKisi(n)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          esitKisi === n ? "text-white" : "border border-line"
                        }`}
                        style={esitKisi === n ? { background: anaRenk } : undefined}
                      >
                        {n} kişi ·{" "}
                        {formatTl(
                          n === 2 ? veri.bol.esitKisi2 : n === 3 ? veri.bol.esitKisi3 : veri.bol.esitKisi4,
                        )}
                      </button>
                    ))}
                  </div>
                ) : null}
              </Section>

              <Section className="space-y-2">
                <p className="text-xs font-semibold text-muted">Bahşiş</p>
                <div className="flex flex-wrap gap-1.5">
                  {BAHSIS_ORANLARI.map((o) => (
                    <button
                      key={o}
                      type="button"
                      onClick={() => setBahsisOran(o)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        bahsisOran === o ? "text-white" : "border border-line"
                      }`}
                      style={bahsisOran === o ? { background: anaRenk } : undefined}
                    >
                      {o === 0 ? "Yok" : `%${o}`}
                    </button>
                  ))}
                </div>
              </Section>

              <p className="text-right text-sm font-semibold">
                Ödenecek {formatTl(toplamOdeme)}
                {bolMod !== "yok" ? (
                  <span className="block text-xs font-normal text-muted">(seçili pay + bahşiş)</span>
                ) : null}
              </p>

              <button
                type="button"
                disabled={oduyor}
                onClick={() => void ode()}
                className="w-full rounded-full py-3.5 text-sm font-semibold text-white disabled:opacity-60"
                style={{ background: anaRenk }}
              >
                {oduyor ? "…" : veri.simulasyon ? "Ödemeyi simüle et" : uiMetin("odemeKart", dil)}
              </button>
              {onHesapIste ? (
                <button
                  type="button"
                  onClick={() => {
                    onHesapIste();
                    onKapat();
                  }}
                  className="w-full rounded-full border py-2.5 text-sm font-semibold"
                  style={{ borderColor: anaRenk, color: anaRenk }}
                >
                  {uiMetin("hesap", dil)}
                </button>
              ) : null}
            </footer>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** Garson çekmecesi — içerik sayfadan gelir. */
export function GarsonAdisyonCekmece({
  acik,
  onKapat,
  baslik,
  children,
}: {
  acik: boolean;
  onKapat: () => void;
  baslik: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!acik) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [acik]);
  if (!acik) return null;
  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/45" role="dialog" aria-modal>
      <button type="button" className="min-h-[8vh] flex-1" aria-label="Kapat" onClick={onKapat} />
      <div className="flex max-h-[90vh] w-full flex-col overflow-hidden rounded-t-3xl bg-card shadow-xl">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="font-semibold">{baslik}</h2>
          <button type="button" onClick={onKapat} className="rounded-full px-3 py-1.5 text-sm font-semibold">
            Kapat
          </button>
        </div>
        <FieldScroll className="flex-1 overflow-y-auto px-4 py-4 pb-8">{children}</FieldScroll>
      </div>
    </div>
  );
}

function FieldScroll({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={className}>{children}</div>;
}

function BolChip({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-3 py-1 text-xs font-semibold ${active ? "bg-stone-800 text-white" : "border border-line"}`}
    >
      {label}
    </button>
  );
}

function Section({
  title,
  className,
  children,
}: {
  title?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      {title ? <p className="text-xs font-semibold text-muted">{title}</p> : null}
      {children}
    </div>
  );
}