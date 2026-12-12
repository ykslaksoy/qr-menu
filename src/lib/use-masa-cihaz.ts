"use client";

import { useMemo } from "react";

const ANAHTAR = "sofra-cihaz-id";

export function masaCihazIdAl(): string {
  if (typeof window === "undefined") return "ssr";
  try {
    let id = localStorage.getItem(ANAHTAR);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(ANAHTAR, id);
    }
    return id;
  } catch {
    return `anon-${Math.random().toString(36).slice(2)}`;
  }
}

export function useMasaCihazId() {
  return useMemo(() => masaCihazIdAl(), []);
}