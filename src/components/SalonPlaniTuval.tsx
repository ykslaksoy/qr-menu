"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatTl } from "@/lib/abonelik";
import { cagriEtiket, dakikaOnce } from "@/lib/garson-istasyon";
import {
  masaHaritaDurumEtiket,
  masaHaritaSinif,
  type MasaHaritaSatir,
} from "@/lib/masa-harita";
import {
  bolgeSabitOgeler,
  rotasyonNorm,
  salonBolgeIcerikSiniri,
  type MasaSalonYerlesim,
  type MasaSekil,
  type SalonPlaniAyar,
  type SalonSabitOge,
} from "@/lib/salon-plani";
import { garsonBasHarfi } from "@/lib/sorumlu-masa";
import type { Masa } from "@/lib/store";

type Surukleme =
  | { tur: "masa"; masaId: string; basX: number; basY: number; origX: number; origY: number }
  | { tur: "sabit"; id: string; basX: number; basY: number; origX: number; origY: number };

type Props = {
  plan: SalonPlaniAyar;
  bolgeId: string;
  masalar: Masa[];
  mod?: "goruntule" | "duzenle";
  simdi?: number;
  haritaMap?: Map<string, MasaHaritaSatir>;
  masaHref?: (masaId: string) => string;
  seciliMasaId?: string | null;
  onSeciliMasa?: (id: string | null) => void;
  onMasaKonum?: (masaId: string, salon: MasaSalonYerlesim) => void;
  onSabitKonum?: (oge: SalonSabitOge) => void;
  /** tuval = tüm kanvas; icerik = masalar + sabitler sınırı */
  fitMod?: "tuval" | "icerik";
  garsonAdMap?: Map<string, string>;
  vurguMasaIdler?: Set<string>;
  className?: string;
};

function sekilSinif(sekil: MasaSekil) {
  if (sekil === "yuvarlak") return "rounded-full";
  if (sekil === "kare") return "rounded-xl";
  return "rounded-2xl";
}

function sabitStil(tur: SalonSabitOge["tur"]) {
  if (tur === "bar") return "bg-stone-700 text-white";
  if (tur === "tezgah") return "bg-amber-800/90 text-white";
  return "bg-stone-400/80 text-stone-900";
}

export function SalonPlaniTuval({
  plan,
  bolgeId,
  masalar,
  mod = "goruntule",
  simdi = Date.now(),
  haritaMap,
  masaHref = (id) => `/g/masa/${id}`,
  seciliMasaId,
  onSeciliMasa,
  onMasaKonum,
  onSabitKonum,
  fitMod = "icerik",
  garsonAdMap,
  vurguMasaIdler,
  className = "",
}: Props) {
  const sabitler = bolgeSabitOgeler(plan, bolgeId);
  const icerikSiniri = salonBolgeIcerikSiniri(plan, bolgeId, masalar);
  const sigdirW =
    fitMod === "icerik" && icerikSiniri ? icerikSiniri.w : plan.genislik;
  const sigdirH =
    fitMod === "icerik" && icerikSiniri ? icerikSiniri.h : plan.yukseklik;
  const kaydirX = fitMod === "icerik" && icerikSiniri ? icerikSiniri.x : 0;
  const kaydirY = fitMod === "icerik" && icerikSiniri ? icerikSiniri.y : 0;
  const containerRef = useRef<HTMLDivElement>(null);
  const [olcek, setOlcek] = useState(1);
  const [surukleme, setSurukleme] = useState<Surukleme | null>(null);
  const pinchBas = useRef<{ mesafe: number; olcek: number } | null>(null);

  const fitEkran = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const pad = 12;
    const kW = (el.clientWidth - pad) / sigdirW;
    const kH = (el.clientHeight - pad) / sigdirH;
    setOlcek(Math.min(2, Math.max(0.55, Math.min(kW, kH))));
  }, [sigdirW, sigdirH]);

  useEffect(() => {
    fitEkran();
    const ro = new ResizeObserver(() => fitEkran());
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [fitEkran, bolgeId, masalar.length, fitMod]);

  function tuvalKoordinat(clientX: number, clientY: number, rect: DOMRect) {
    const x = (clientX - rect.left) / olcek;
    const y = (clientY - rect.top) / olcek;
    return { x, y };
  }

  function pointerDownMasa(e: React.PointerEvent, masa: Masa) {
    if (mod !== "duzenle" || !masa.salon) return;
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setSurukleme({
      tur: "masa",
      masaId: masa.id,
      basX: e.clientX,
      basY: e.clientY,
      origX: masa.salon.x,
      origY: masa.salon.y,
    });
    onSeciliMasa?.(masa.id);
  }

  function pointerDownSabit(e: React.PointerEvent, oge: SalonSabitOge) {
    if (mod !== "duzenle") return;
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setSurukleme({
      tur: "sabit",
      id: oge.id,
      basX: e.clientX,
      basY: e.clientY,
      origX: oge.x,
      origY: oge.y,
    });
  }

  function pointerMove(e: React.PointerEvent) {
    if (!surukleme) return;
    const dx = (e.clientX - surukleme.basX) / olcek;
    const dy = (e.clientY - surukleme.basY) / olcek;
  const nx = Math.round(Math.max(0, Math.min(plan.genislik - 40, surukleme.origX + dx)));
    const ny = Math.round(Math.max(0, Math.min(plan.yukseklik - 40, surukleme.origY + dy)));
    if (surukleme.tur === "masa") {
      const masa = masalar.find((m) => m.id === surukleme.masaId);
      if (masa?.salon && onMasaKonum) {
        onMasaKonum(surukleme.masaId, { ...masa.salon, x: nx, y: ny });
      }
    } else {
      const oge = sabitler.find((s) => s.id === surukleme.id);
      if (oge && onSabitKonum) {
        onSabitKonum({ ...oge, x: nx, y: ny });
      }
    }
  }

  function pointerUp() {
    setSurukleme(null);
  }

  function touchPinch(e: React.TouchEvent) {
    if (e.touches.length === 2) {
      const dx = e.touches[0]!.clientX - e.touches[1]!.clientX;
      const dy = e.touches[0]!.clientY - e.touches[1]!.clientY;
      const mesafe = Math.hypot(dx, dy);
      if (!pinchBas.current) {
        pinchBas.current = { mesafe, olcek };
      } else {
        const oran = mesafe / pinchBas.current.mesafe;
        setOlcek(Math.min(2, Math.max(0.35, pinchBas.current.olcek * oran)));
      }
    } else {
      pinchBas.current = null;
    }
  }

  return (
    <div className={className}>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          className="rounded-full border border-line px-2.5 py-1 font-semibold"
          onClick={() => setOlcek((o) => Math.min(2, o + 0.1))}
        >
          +
        </button>
        <button
          type="button"
          className="rounded-full border border-line px-2.5 py-1 font-semibold"
          onClick={() => setOlcek((o) => Math.max(0.35, o - 0.1))}
        >
          −
        </button>
        <button type="button" className="rounded-full border border-line px-2.5 py-1" onClick={fitEkran}>
          Sığdır
        </button>
        <span className="text-muted">{Math.round(olcek * 100)}%</span>
      </div>
      <div
        ref={containerRef}
        className="relative max-h-[min(70vh,520px)] min-h-[220px] overflow-auto rounded-2xl border border-line bg-[#f4f1ec] touch-pan-x touch-pan-y"
        onTouchMove={touchPinch}
        onTouchEnd={() => {
          pinchBas.current = null;
        }}
      >
        <div
          style={{
            width: Math.ceil(sigdirW * olcek),
            height: Math.ceil(sigdirH * olcek),
          }}
        >
          <div
            className="relative"
            style={{
              width: plan.genislik,
              height: plan.yukseklik,
              transform: `scale(${olcek})`,
              transformOrigin: "0 0",
              marginLeft: -kaydirX * olcek,
              marginTop: -kaydirY * olcek,
            }}
            onPointerMove={pointerMove}
            onPointerUp={pointerUp}
            onPointerCancel={pointerUp}
          >
            <div
              className="absolute rounded-xl border border-stone-300/80 bg-[#faf8f5] shadow-inner"
              style={
                icerikSiniri && fitMod === "icerik"
                  ? {
                      left: icerikSiniri.x,
                      top: icerikSiniri.y,
                      width: icerikSiniri.w,
                      height: icerikSiniri.h,
                    }
                  : { inset: 0 }
              }
              aria-hidden
            />

            {sabitler.map((oge) => (
              <div
                key={oge.id}
                role="presentation"
                onPointerDown={(e) => pointerDownSabit(e, oge)}
                className={`absolute flex items-center justify-center text-[11px] font-semibold shadow-sm ${sabitStil(oge.tur)} ${mod === "duzenle" ? "cursor-grab active:cursor-grabbing" : ""}`}
                style={{
                  left: oge.x,
                  top: oge.y,
                  width: oge.w,
                  height: oge.h,
                  transform: `rotate(${rotasyonNorm(oge.rotasyon)}deg)`,
                }}
              >
                {oge.ad ?? oge.tur}
              </div>
            ))}

            {masalar.map((masa) => {
              const s = masa.salon;
              if (!s) return null;
              const harita = haritaMap?.get(masa.id);
              const cerceve =
                harita != null
                  ? masaHaritaSinif(harita.durum, harita.uzunBekleme)
                  : "border-dashed border-line bg-white/90";
              const secili = seciliMasaId === masa.id;
              const vurgu = vurguMasaIdler?.has(masa.id);
              const sorumlular = masa.sorumluGarsonIdler ?? [];
              const icerik = (
                <div
                  className={`flex h-full w-full flex-col items-center justify-center border-2 p-1 text-center shadow-sm ${sekilSinif(s.sekil)} ${cerceve} ${secili ? "ring-2 ring-brand ring-offset-1" : ""} ${vurgu ? "ring-2 ring-amber-500 ring-offset-1" : ""} ${mod === "duzenle" ? "cursor-grab active:cursor-grabbing" : "hover:brightness-[0.98]"}`}
                  style={{
                    transform: `rotate(${rotasyonNorm(s.rotasyon)}deg)`,
                  }}
                >
                  <span className="text-[11px] font-bold leading-tight">{masa.ad}</span>
                  {sorumlular.length ? (
                    <span className="mt-0.5 flex flex-wrap justify-center gap-0.5">
                      {sorumlular.map((uid) => (
                        <span
                          key={uid}
                          className="rounded-full bg-stone-900/85 px-1 text-[8px] font-bold text-white"
                          title={garsonAdMap?.get(uid)}
                        >
                          {garsonBasHarfi(garsonAdMap?.get(uid) ?? "?")}
                        </span>
                      ))}
                    </span>
                  ) : null}
                  {harita && mod === "goruntule" ? (
                    <>
                      <span className="mt-0.5 text-[9px] font-semibold uppercase opacity-80">
                        {harita.uzunBekleme ? "Uzun bekleme" : masaHaritaDurumEtiket(harita.durum)}
                      </span>
                      {harita.kalan > 0 ? (
                        <span className="text-[10px] font-semibold tabular-nums">{formatTl(harita.kalan)}</span>
                      ) : null}
                      {harita.cagri ? (
                        <span className="line-clamp-2 text-[9px] font-medium text-amber-900">
                          {cagriEtiket(harita.cagri)}
                        </span>
                      ) : null}
                      {harita.enEski ? (
                        <span className="text-[9px] opacity-70">{dakikaOnce(harita.enEski, simdi)}</span>
                      ) : null}
                    </>
                  ) : null}
                </div>
              );
              const stiller: React.CSSProperties = {
                left: s.x,
                top: s.y,
                width: s.w,
                height: s.h,
                position: "absolute",
              };
              if (mod === "duzenle") {
                return (
                  <div
                    key={masa.id}
                    style={stiller}
                    onPointerDown={(e) => pointerDownMasa(e, masa)}
                  >
                    {icerik}
                  </div>
                );
              }
              return (
                <Link key={masa.id} href={masaHref(masa.id)} style={stiller} className="block">
                  {icerik}
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}