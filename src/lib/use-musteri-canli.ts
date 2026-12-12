"use client";

import { useEffect } from "react";
import type { CanliOlay } from "@/lib/canli-bus";

type Opts = {
  slug?: string;
  enabled?: boolean;
  onOlay?: (olay: CanliOlay) => void;
};

export function useMusteriCanli({ slug, enabled = true, onOlay }: Opts) {
  useEffect(() => {
    if (!slug || !enabled || !onOlay) return;
    let kapali = false;
    const es = new EventSource(`/api/m/${slug}/canli-musteri`);
    es.onmessage = (ev) => {
      if (kapali) return;
      try {
        const olay = JSON.parse(ev.data) as CanliOlay;
        if (olay.tur === "ping") return;
        onOlay(olay);
      } catch {
        /* */
      }
    };
    return () => {
      kapali = true;
      es.close();
    };
  }, [slug, enabled, onOlay]);
}