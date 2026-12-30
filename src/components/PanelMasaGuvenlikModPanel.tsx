"use client";

import { useState } from "react";
import type { Isletme } from "@/lib/store";
import {
  masaGuvenlikAl,
  type GuvenlikModu,
  type MasaGuvenlikAyarlari,
} from "@/lib/masa-oturum-client";
import {
  VARSAYILAN_KONUM_METRE,
  MIN_KONUM_METRE,
  MAX_KONUM_METRE,
  isletmeKonumTanimli,
  konumMetreSinirla,
  konumOzetMetin,
} from "@/lib/masa-konum";

type Props = {
  isletme: Isletme;
  onKaydet: (sonraki: Isletme) => void;
  /** Ayarlar sayfasında diğer alanlar ayrı; sadece mod bölümü */
  compactBaslik?: boolean;
};

export function PanelMasaGuvenlikModPanel({ isletme, onKaydet, compactBaslik }: Props) {
  const g = masaGuvenlikAl(isletme);
  const [konumMesaj, setKonumMesaj] = useState("");
  const [konumYukleniyor, setKonumYukleniyor] = useState(false);

  function patch(p: Partial<MasaGuvenlikAyarlari>) {
    onKaydet({
      ...isletme,
      masaGuvenlik: { ...g, ...p },
    });
  }

  const mod = g.guvenlikModu ?? "garson_onay";
  const konumKayitli = isletmeKonumTanimli(g.konum);

  async function suAnkiKonumuKaydet() {
    setKonumMesaj("");
    if (!navigator.geolocation) {
      setKonumMesaj("Tarayıcı konum desteklemiyor — enlem/boylamı elle girebilirsiniz.");
      return;
    }
    setKonumYukleniyor(true);
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 15_000,
          maximumAge: 0,
        });
      });
      const metre = konumMetreSinirla(g.konum?.metre ?? VARSAYILAN_KONUM_METRE);
      patch({
        guvenlikModu: "garson_onay_konum",
        konum: {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          metre,
        },
      });
      setKonumMesaj("İşletme konumu kaydedildi.");
    } catch {
      setKonumMesaj("Konum alınamadı. İzin verin veya tekrar deneyin.");
    } finally {
      setKonumYukleniyor(false);
    }
  }

  return (
    <section className="rounded-2xl border border-line bg-card p-4 shadow-sm sm:p-5">
      {!compactBaslik ? (
        <>
          <h2 className="text-lg font-semibold">Güvenlik modu</h2>
          <p className="mt-1 text-sm text-muted">
            Müşteri menüyü görür; sipariş için masa oturumu ve onay gerekir. Seçtiğiniz mod garson
            uygulamasındaki talepleri belirler.
          </p>
        </>
      ) : (
        <p className="text-sm font-semibold">Güvenlik modu</p>
      )}

      <fieldset className="mt-4 space-y-3" disabled={!g.aktif}>
        <label className="flex cursor-pointer gap-3 rounded-xl border border-line/80 p-3 has-[:checked]:border-brand/40 has-[:checked]:bg-brand/5">
          <input
            type="radio"
            name="guvenlikModu"
            className="mt-1"
            checked={mod === "garson_onay"}
            onChange={() => patch({ guvenlikModu: "garson_onay" as GuvenlikModu })}
          />
          <span className="text-sm">
            <span className="font-medium">Garson onayı</span>
            <span className="mt-0.5 block text-muted">
              Müşteri &quot;Sipariş vermek istiyorum&quot; der; garson masaya gelip onaylar. Konum
              sorulmaz.
            </span>
          </span>
        </label>

        <label className="flex cursor-pointer gap-3 rounded-xl border border-line/80 p-3 has-[:checked]:border-brand/40 has-[:checked]:bg-brand/5">
          <input
            type="radio"
            name="guvenlikModu"
            className="mt-1"
            checked={mod === "garson_onay_konum"}
            onChange={() =>
              patch({
                guvenlikModu: "garson_onay_konum" as GuvenlikModu,
                konum: g.konum ?? {
                  lat: 0,
                  lng: 0,
                  metre: VARSAYILAN_KONUM_METRE,
                },
              })
            }
          />
          <span className="text-sm">
            <span className="font-medium">Garson onayı + konum</span>
            <span className="mt-0.5 block text-muted">
              Müşteri masadaysa konumla otomatik açılır; uzaktaysa veya izin vermezse garson onaylar.
            </span>
          </span>
        </label>

        {mod === "garson_onay_konum" ? (
          <div className="space-y-3 rounded-xl border border-line/70 bg-[#faf8f5]/60 p-3 sm:p-4">
            <button
              type="button"
              disabled={konumYukleniyor}
              onClick={() => void suAnkiKonumuKaydet()}
              className="w-full rounded-xl border border-brand/30 bg-white px-3 py-2.5 text-sm font-medium text-brand-dark hover:bg-brand/5 disabled:opacity-60 sm:w-auto"
            >
              {konumYukleniyor ? "Konum alınıyor…" : "Şu anki konumumu işletme konumu yap"}
            </button>
            {konumMesaj ? <p className="text-xs text-muted">{konumMesaj}</p> : null}
            <label className="block text-sm">
              <span className="text-muted">Kabul mesafesi (metre)</span>
              <input
                type="range"
                min={MIN_KONUM_METRE}
                max={MAX_KONUM_METRE}
                step={5}
                value={konumMetreSinirla(g.konum?.metre ?? VARSAYILAN_KONUM_METRE)}
                onChange={(e) => {
                  const metre = konumMetreSinirla(Number(e.target.value));
                  const mevcut = g.konum ?? { lat: 0, lng: 0, metre };
                  patch({ konum: { ...mevcut, metre } });
                }}
                className="mt-2 w-full"
              />
              <p className="mt-1 text-center text-xs font-medium tabular-nums">
                {konumMetreSinirla(g.konum?.metre ?? VARSAYILAN_KONUM_METRE)} m
                <span className="font-normal text-muted"> ({MIN_KONUM_METRE}–{MAX_KONUM_METRE})</span>
              </p>
            </label>
            {konumKayitli && g.konum ? (
              <p className="text-xs text-muted">
                Kayıtlı konum: <span className="font-mono text-foreground/85">{konumOzetMetin(g.konum)}</span>
              </p>
            ) : (
              <p className="text-xs text-amber-900">
                Henüz işletme konumu yok — müşteriye konum sorulmaz, yalnızca garson onayı kullanılır.
              </p>
            )}
          </div>
        ) : null}
      </fieldset>
      {!g.aktif ? (
        <p className="mt-2 text-xs text-muted">Modu değiştirmek için önce masa güvenliğini açın (Ayarlar).</p>
      ) : null}
    </section>
  );
}