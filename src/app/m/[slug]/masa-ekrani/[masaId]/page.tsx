"use client";

import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { masaCihazIdAl } from "@/lib/use-masa-cihaz";

type MenuOz = {
  kafeAdi: string;
  masaGuvenlikAktif?: boolean;
};

export default function MasaEkraniPage() {
  const params = useParams<{ slug: string; masaId: string }>();
  const slug = params.slug;
  const masaId = params.masaId;
  const searchParams = useSearchParams();
  const girisToken = searchParams.get("giris");
  const cihazId = masaCihazIdAl();

  const [menu, setMenu] = useState<MenuOz | null>(null);
  const [donenQr, setDonenQr] = useState<string | null>(null);
  const [mesaj, setMesaj] = useState("");
  const [oturumAcik, setOturumAcik] = useState(false);

  const menuYukle = useCallback(async () => {
    const r = await fetch(`/api/m/${slug}`);
    if (r.ok) setMenu((await r.json()) as MenuOz);
  }, [slug]);

  const donenQrYenile = useCallback(async () => {
    const r = await fetch(
      `/api/m/${slug}/masa-oturum?donenQr=1&masaId=${encodeURIComponent(masaId)}`,
    );
    if (!r.ok) return;
    const veri = (await r.json()) as { token: string };
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/m/${slug}?masa=${encodeURIComponent(masaId)}&donen=${encodeURIComponent(veri.token)}`;
    const img = await QRCode.toDataURL(url, { width: 280, margin: 2 });
    setDonenQr(img);
  }, [slug, masaId]);

  const tabletBaglan = useCallback(async () => {
    await fetch(`/api/m/${slug}/masa-oturum`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        islem: "tarama",
        masaId,
        cihazId,
        donenQrToken: girisToken ?? undefined,
      }),
    });
    const durum = await fetch(
      `/api/m/${slug}/masa-oturum?masaId=${encodeURIComponent(masaId)}&cihazId=${encodeURIComponent(cihazId)}`,
    );
    if (durum.ok) {
      const d = (await durum.json()) as { durum?: string };
      setOturumAcik(d.durum === "izinli");
    }
  }, [slug, masaId, cihazId, girisToken]);

  useEffect(() => {
    void menuYukle();
    void tabletBaglan();
  }, [menuYukle, tabletBaglan]);

  useEffect(() => {
    void donenQrYenile();
    const t = setInterval(() => void donenQrYenile(), 30_000);
    return () => clearInterval(t);
  }, [donenQrYenile]);

  async function cagri(tur: "garson" | "hesap") {
    setMesaj("");
    const r = await fetch(`/api/m/${slug}/siparis`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ masaId, cagri: tur, cihazId }),
    });
    if (r.ok) {
      setMesaj(tur === "hesap" ? "Hesap istendi." : "Garson çağrıldı.");
    }
  }

  return (
    <div className="mx-auto flex min-h-full max-w-lg flex-col items-center px-4 py-8">
      <p className="text-center text-sm text-muted">{menu?.kafeAdi ?? "Sofra"} · Masa ekranı</p>
      <h1 className="mt-2 text-center text-2xl font-semibold">Masadan sipariş</h1>

      {donenQr ? (
        <img
          src={donenQr}
          alt="Giriş QR"
          className="mt-6 rounded-2xl border border-line bg-white p-3 shadow-sm"
        />
      ) : null}
      <p className="mt-2 text-center text-xs text-muted">Giriş QR — 30 sn&apos;de bir yenilenir (fotoğrafa karşı)</p>

      {oturumAcik ? (
        <div className="mt-8 flex w-full flex-col gap-2">
          <Link
            href={`/m/${slug}?masa=${encodeURIComponent(masaId)}&siparis=1`}
            className="rounded-full bg-brand py-3 text-center font-semibold text-white"
          >
            Menüye git / sipariş ver
          </Link>
          <button
            type="button"
            onClick={() => void cagri("garson")}
            className="rounded-full border border-line py-3 font-semibold"
          >
            Garson çağır
          </button>
          <button
            type="button"
            onClick={() => void cagri("hesap")}
            className="rounded-full border border-line py-3 font-semibold"
          >
            Hesap iste
          </button>
        </div>
      ) : (
        <p className="mt-6 text-center text-sm text-muted">
          Tablet oturumu — garson masa oturumunu açtığında sipariş aktif olur.
        </p>
      )}
      {mesaj ? <p className="mt-4 text-center text-sm text-brand">{mesaj}</p> : null}
    </div>
  );
}