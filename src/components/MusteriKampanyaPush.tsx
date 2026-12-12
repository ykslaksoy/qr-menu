"use client";

import { useCallback, useEffect, useState } from "react";

const STORAGE = "sofra-push-endpoint-";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

type Props = {
  slug: string;
  kafeAdi: string;
};

export function MusteriKampanyaPush({ slug, kafeAdi }: Props) {
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [aktif, setAktif] = useState(false);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [mesaj, setMesaj] = useState<string | null>(null);
  const [iosIpucu, setIosIpucu] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent;
    const ios = /iPad|iPhone|iPod/.test(ua);
    const standalone = "standalone" in navigator && (navigator as Navigator & { standalone?: boolean }).standalone;
    setIosIpucu(ios && !standalone);
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        const r = await fetch(`/api/m/${slug}/push/subscribe`);
        const veri = (await r.json()) as { yapilandirildi?: boolean; publicKey?: string };
        if (veri.yapilandirildi && veri.publicKey) {
          setPublicKey(veri.publicKey);
          const ep = localStorage.getItem(STORAGE + slug);
          setAktif(Boolean(ep));
        }
      } finally {
        setYukleniyor(false);
      }
    })();
  }, [slug]);

  const swHazir = useCallback(async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return false;
    const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    await reg.update();
    return reg;
  }, []);

  async function aboneOl() {
    if (!publicKey) return;
    setMesaj(null);
    try {
      const reg = await swHazir();
      if (!reg) {
        setMesaj("Tarayıcınız bildirimleri desteklemiyor.");
        return;
      }
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setMesaj("Bildirim izni verilmedi.");
        return;
      }
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
      const json = sub.toJSON();
      const yanit = await fetch(`/api/m/${slug}/push/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscription: { endpoint: json.endpoint, keys: json.keys },
          kvkkTicariOnay: true,
        }),
      });
      if (!yanit.ok) throw new Error("Kayıt başarısız");
      localStorage.setItem(STORAGE + slug, json.endpoint ?? "");
      setAktif(true);
      setMesaj("Kampanya bildirimleri açıldı.");
    } catch {
      setMesaj("Abonelik kurulamadı.");
    }
  }

  async function iptalEt() {
    const endpoint = localStorage.getItem(STORAGE + slug);
    if (endpoint) {
      await fetch(`/api/m/${slug}/push/subscribe`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      });
      localStorage.removeItem(STORAGE + slug);
    }
    setAktif(false);
    setMesaj("Bildirimler kapatıldı.");
  }

  if (yukleniyor || !publicKey) return null;

  return (
    <section className="rounded-xl border border-line bg-card/80 p-4 text-sm">
      <p className="font-semibold">Kampanyalardan haberdar et</p>
      <p className="mt-1 text-muted">
        {kafeAdi} anlık kampanyaları için bildirim almak istiyorum. Kişisel verilerimin ve iletişim
        bilgilerimin KVKK ve 6563 sayılı Elektronik Ticaretin Düzenlenmesi Hakkında Kanun kapsamında
        ticari elektronik ileti amacıyla işlenmesini kabul ediyorum. İstediğim zaman buradan iptal
        edebilirim.
      </p>
      {iosIpucu ? (
        <p className="mt-2 text-xs text-amber-800">
          iPhone: Bildirimler için menüyü Safari&apos;den Ana Ekrana Ekle (iOS 16.4+).
        </p>
      ) : null}
      <label className="mt-3 flex cursor-pointer items-center gap-2">
        <input
          type="checkbox"
          className="h-4 w-4"
          checked={aktif}
          onChange={(e) => void (e.target.checked ? aboneOl() : iptalEt())}
        />
        Bildirimleri aç
      </label>
      {mesaj ? <p className="mt-2 text-xs text-muted">{mesaj}</p> : null}
    </section>
  );
}