"use client";

import { useEffect, useRef } from "react";
import { siparisBipCal } from "@/lib/siparis-bip";
import type { CanliOlay } from "@/lib/canli-bus";
import { sorumluCanliBildirimBenim } from "@/lib/sorumlu-masa";
import type { Isletme, Siparis } from "@/lib/store";

type Opts = {
  slug: string | undefined;
  enabled?: boolean;
  kullaniciId?: string | null;
  isletme?: Isletme | null;
  /** Sipariş kimliği ile üstlenme / eskalasyon kontrolü */
  siparisBul?: (id: string) => Siparis | undefined;
  onOlay?: (olay: CanliOlay) => void;
  /** Yeni sipariş / çağrıda bip + toast callback */
  onBildirim?: (mesaj: string, tur: CanliOlay["tur"], oncelikli?: boolean) => void;
};

/** SSE + gizli sekmede Notification; bip farklı olaylarda. */
export function usePersonelCanli({
  slug,
  enabled = true,
  kullaniciId,
  isletme,
  siparisBul,
  onOlay,
  onBildirim,
}: Opts) {
  const onOlayRef = useRef(onOlay);
  const onBildirimRef = useRef(onBildirim);
  const kullaniciRef = useRef(kullaniciId);
  const isletmeRef = useRef(isletme);
  const siparisBulRef = useRef(siparisBul);
  onOlayRef.current = onOlay;
  onBildirimRef.current = onBildirim;
  kullaniciRef.current = kullaniciId;
  isletmeRef.current = isletme;
  siparisBulRef.current = siparisBul;

  useEffect(() => {
    if (!slug || !enabled || typeof window === "undefined") return;

    let es: EventSource | null = null;
    let kapali = false;

    function baglan() {
      if (kapali) return;
      es = new EventSource(`/api/m/${slug}/canli`);
      es.onmessage = (ev) => {
        try {
          const olay = JSON.parse(ev.data) as CanliOlay;
          onOlayRef.current?.(olay);
          if (olay.tur === "ping") return;

          if (
            olay.tur === "siparis" ||
            olay.tur === "cagri" ||
            olay.tur === "hazir" ||
            olay.tur === "masa_talep" ||
            olay.tur === "adisyon_itiraz"
          ) {
            const i = isletmeRef.current;
            const uid = kullaniciRef.current;
            const masaId = "masaId" in olay ? olay.masaId : undefined;
            const siparisId = "siparisId" in olay ? olay.siparisId : undefined;
            const ilgiliSiparis = siparisId ? siparisBulRef.current?.(siparisId) : undefined;
            const benim = i
              ? sorumluCanliBildirimBenim(uid, i, {
                  masaId,
                  olayTs: olay.ts,
                  ilgiliSiparis,
                })
              : true;
            const oncelikli =
              Boolean(
                uid &&
                  masaId &&
                  i &&
                  (i.masalar.find((m) => m.id === masaId)?.sorumluGarsonIdler ?? []).includes(uid),
              ) && benim;
            if (!benim) return;

            siparisBipCal();
            const mesaj =
              olay.tur === "cagri"
                ? `${olay.masaAd ?? "Masa"} çağrı`
                : olay.tur === "hazir"
                  ? `${olay.masaAd ?? "Masa"} hazır`
                  : olay.tur === "masa_talep"
                    ? `${olay.masaAd ?? "Masa"} masa talebi`
                    : olay.tur === "adisyon_itiraz"
                      ? `${olay.masaAd ?? "Masa"} — adisyon itirazı`
                      : `${olay.masaAd ?? "Masa"} yeni sipariş`;
            onBildirimRef.current?.(mesaj, olay.tur, oncelikli);

            if (document.visibilityState === "hidden" && "Notification" in window) {
              if (Notification.permission === "granted") {
                try {
                  new Notification("Sofra", { body: mesaj, tag: `sofra-${olay.tur}` });
                } catch {
                  /* */
                }
              } else if (Notification.permission === "default") {
                void Notification.requestPermission();
              }
            }
          }
        } catch {
          /* */
        }
      };
      es.onerror = () => {
        es?.close();
        es = null;
        if (!kapali) setTimeout(baglan, 3000);
      };
    }

    baglan();
    return () => {
      kapali = true;
      es?.close();
    };
  }, [slug, enabled]);
}
