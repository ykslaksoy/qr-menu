"use client";

import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import type { GuvenlikModu, MasaCihazSonuc } from "@/lib/masa-oturum-client";
import { masaCihazIdAl } from "@/lib/use-masa-cihaz";

const KONUM_ACIKLAMA =
  "Siparişin masadan geldiğini doğrulamak için konumunuzu bir kez kontrol ediyoruz; izin vermezseniz garson onaylar.";

type Props = {
  slug: string;
  masaId: string;
  masaAd: string;
  anaRenk: string;
  guvenlikAktif: boolean;
  guvenlikModu?: GuvenlikModu;
  /** garson_onay_konum ve işletme konumu kayıtlı */
  konumKontrolAktif?: boolean;
  /** URL ?katil= — masaya katıl QR okutuldu */
  katilTokenFromUrl?: string | null;
  donenTokenFromUrl?: string | null;
  onSiparisAcik: (acik: boolean) => void;
};

export function MusteriMasaOturum({
  slug,
  masaId,
  masaAd,
  anaRenk,
  guvenlikAktif,
  guvenlikModu = "garson_onay",
  konumKontrolAktif = false,
  katilTokenFromUrl,
  donenTokenFromUrl,
  onSiparisAcik,
}: Props) {
  const [durum, setDurum] = useState<MasaCihazSonuc | null>(null);
  const [pin, setPin] = useState("");
  const [mesaj, setMesaj] = useState("");
  const [yukleniyor, setYukleniyor] = useState(false);
  const [konumOnayAdimi, setKonumOnayAdimi] = useState(false);
  const cihazId = masaCihazIdAl();

  const senkron = useCallback(
    async (json?: Record<string, unknown>) => {
      if (!guvenlikAktif) {
        onSiparisAcik(true);
        return;
      }
      if (json) {
        const d = json as MasaCihazSonuc & { pinGoster?: string; birincilCihaz?: boolean };
        setDurum(d);
        onSiparisAcik(d.durum === "izinli");
        return;
      }
      const yanit = await fetch(
        `/api/m/${slug}/masa-oturum?masaId=${encodeURIComponent(masaId)}&cihazId=${encodeURIComponent(cihazId)}`,
      );
      if (!yanit.ok) return;
      const veri = (await yanit.json()) as MasaCihazSonuc;
      setDurum(veri);
      onSiparisAcik(veri.durum === "izinli");
    },
    [slug, masaId, cihazId, guvenlikAktif, onSiparisAcik],
  );

  const tarama = useCallback(
    async (opts?: { katilQrToken?: string | null; donenQrToken?: string | null }) => {
      const yanit = await fetch(`/api/m/${slug}/masa-oturum`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          islem: "tarama",
          masaId,
          cihazId,
          katilQrToken: opts?.katilQrToken || undefined,
          donenQrToken: opts?.donenQrToken || undefined,
        }),
      });
      if (yanit.ok) await senkron((await yanit.json()) as Record<string, unknown>);
    },
    [slug, masaId, cihazId, senkron],
  );

  useEffect(() => {
    if (!guvenlikAktif) return;
    void tarama({ katilQrToken: katilTokenFromUrl, donenQrToken: donenTokenFromUrl });
  }, [guvenlikAktif, tarama, katilTokenFromUrl, donenTokenFromUrl]);

  useEffect(() => {
    if (!guvenlikAktif) return;
    const t = setInterval(() => void senkron(), 5000);
    return () => clearInterval(t);
  }, [guvenlikAktif, senkron]);

  async function siparisTalep(konumDene: boolean) {
    setYukleniyor(true);
    setMesaj("");
    setKonumOnayAdimi(false);
    let konum: { lat: number; lng: number } | undefined;
    if (konumDene && konumKontrolAktif && guvenlikModu === "garson_onay_konum") {
      try {
        konum = await new Promise<{ lat: number; lng: number }>((resolve, reject) => {
          if (!navigator.geolocation) reject(new Error("yok"));
          navigator.geolocation.getCurrentPosition(
            (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
            () => reject(new Error("red")),
            { timeout: 12_000, maximumAge: 30_000, enableHighAccuracy: true },
          );
        });
      } catch {
        /* izin yok → garson onayı */
      }
    }
    const yanit = await fetch(`/api/m/${slug}/masa-oturum`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ islem: "siparis-talep", masaId, cihazId, konum }),
    });
    const body = (await yanit.json()) as MasaCihazSonuc & { konumOnay?: boolean };
    setYukleniyor(false);
    if (yanit.ok) {
      if (body.konumOnay || body.durum === "izinli") {
        setMesaj("Konumunuz doğrulandı — sipariş verebilirsiniz.");
      } else if (konumDene && konum) {
        setMesaj("Masaya yakın görünmüyorsunuz; garsona haber verildi.");
      } else {
        setMesaj("Garsona haber verildi — kısa süre içinde masanıza gelecek.");
      }
      await senkron(body as Record<string, unknown>);
    }
  }

  function siparisButonuBas() {
    if (konumKontrolAktif && guvenlikModu === "garson_onay_konum") {
      setKonumOnayAdimi(true);
      setMesaj("");
      return;
    }
    void siparisTalep(false);
  }

  async function pinGonder(e: React.FormEvent) {
    e.preventDefault();
    if (pin.length !== 4) return;
    setYukleniyor(true);
    setMesaj("");
    const yanit = await fetch(`/api/m/${slug}/masa-oturum`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ islem: "pin-katil", masaId, cihazId, pin }),
    });
    const body = (await yanit.json()) as {
      sonuc?: { durum: string; kalan?: number };
    } & MasaCihazSonuc;
    setYukleniyor(false);
    if (body.sonuc?.durum === "yanlis") {
      setMesaj(`PIN hatalı — ${body.sonuc.kalan ?? 0} deneme hakkınız kaldı.`);
      setPin("");
    } else if (body.sonuc?.durum === "kilitli") {
      setMesaj("Çok fazla hatalı deneme — garsona haber verildi.");
    } else if (body.sonuc?.durum === "tamam") {
      setMesaj("Masaya katıldınız — sipariş verebilirsiniz.");
      setPin("");
    }
    await senkron(body as Record<string, unknown>);
  }

  async function garsonCagirKatil() {
    setYukleniyor(true);
    await fetch(`/api/m/${slug}/masa-oturum`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ islem: "garson-cagir-katil", masaId, cihazId }),
    });
    setYukleniyor(false);
    setMesaj("Garson onayı bekleniyor…");
    await senkron();
  }

  if (!guvenlikAktif) return null;

  const d = durum?.durum ?? "menu_only";

  if (
    d === "izinli" &&
    durum &&
    "birincilCihaz" in durum &&
    durum.birincilCihaz &&
    durum.pinGoster
  ) {
    return (
      <BirincilCihazKarti
        slug={slug}
        masaId={masaId}
        cihazId={cihazId}
        anaRenk={anaRenk}
        pin={durum.pinGoster}
      />
    );
  }

  if (d === "menu_only") {
    return (
      <Kart anaRenk={anaRenk}>
        <p className="text-sm text-muted">
          Menüyü inceleyebilirsiniz. Sipariş için{" "}
          {konumKontrolAktif ? "konum doğrulaması veya garson" : "garson"} onayı gerekir.
        </p>
        {konumOnayAdimi ? (
          <div className="mt-3 space-y-2">
            <p className="text-xs leading-snug text-muted">{KONUM_ACIKLAMA}</p>
            <button
              type="button"
              disabled={yukleniyor}
              onClick={() => void siparisTalep(true)}
              className="w-full rounded-full py-3 text-sm font-semibold text-white disabled:opacity-60"
              style={{ background: anaRenk }}
            >
              Konumumu kontrol et
            </button>
            <button
              type="button"
              disabled={yukleniyor}
              onClick={() => void siparisTalep(false)}
              className="w-full rounded-full border py-2.5 text-sm font-medium disabled:opacity-60"
              style={{ borderColor: anaRenk + "66", color: anaRenk }}
            >
              Garson onaylasın
            </button>
            <button
              type="button"
              className="w-full text-center text-xs text-muted underline"
              onClick={() => setKonumOnayAdimi(false)}
            >
              Vazgeç
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={yukleniyor}
            onClick={siparisButonuBas}
            className="mt-3 w-full rounded-full py-3 text-sm font-semibold text-white disabled:opacity-60"
            style={{ background: anaRenk }}
          >
            Sipariş vermek istiyorum
          </button>
        )}
        {mesaj ? <p className="mt-2 text-center text-xs text-muted">{mesaj}</p> : null}
      </Kart>
    );
  }

  if (d === "siparis_bekle" || d === "talep_bekle") {
    return (
      <Kart anaRenk={anaRenk}>
        <p className="text-center text-sm font-medium">
          {durum && "mesaj" in durum ? durum.mesaj : "Garson onayı bekleniyor…"}
        </p>
        <p className="mt-1 text-center text-xs text-muted">{masaAd}</p>
      </Kart>
    );
  }

  if (d === "pin_bekle") {
    return (
      <Kart anaRenk={anaRenk}>
        <p className="text-sm font-medium">Bu masada açık oturum var</p>
        <p className="mt-1 text-xs text-muted">
          Önce masadaki telefonda görünen <strong>katıl QR</strong> kodunu okutun. Olmazsa PIN girin.
        </p>
        <form onSubmit={(e) => void pinGonder(e)} className="mt-3 flex gap-2">
          <input
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={4}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
            placeholder="PIN (yedek)"
            className="flex-1 rounded-xl border border-line px-3 py-2 text-center text-lg font-semibold tracking-widest"
            autoComplete="off"
          />
          <button
            type="submit"
            disabled={yukleniyor || pin.length !== 4}
            className="rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            style={{ background: anaRenk }}
          >
            Katıl
          </button>
        </form>
        <button
          type="button"
          className="mt-3 w-full text-center text-xs text-muted underline"
          onClick={() => void garsonCagirKatil()}
        >
          PIN&apos;i bilmiyorum, garson çağır
        </button>
        {mesaj ? <p className="mt-2 text-center text-xs text-amber-800">{mesaj}</p> : null}
      </Kart>
    );
  }

  if (d === "pin_kilitli") {
    const bitis =
      durum && "bitisIso" in durum && durum.bitisIso
        ? new Date(durum.bitisIso).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })
        : "";
    return (
      <Kart anaRenk={anaRenk}>
        <p className="text-sm font-medium text-amber-900">PIN denemeleri kilitlendi</p>
        <p className="mt-1 text-xs text-muted">
          {bitis ? `${bitis}’e kadar` : "Bir süre"} tekrar deneyemezsiniz. Katıl QR okutmayı deneyin veya
          garson çağırın.
        </p>
        <button
          type="button"
          className="mt-3 w-full rounded-full border py-2 text-xs font-semibold"
          style={{ borderColor: anaRenk + "66", color: anaRenk }}
          onClick={() => void garsonCagirKatil()}
        >
          Garsondan onay iste
        </button>
      </Kart>
    );
  }

  if (d === "hesap") {
    return (
      <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-center text-sm text-amber-950">
        Hesap istendi — yeni sipariş verilemez.
      </p>
    );
  }

  if (d === "suresi_doldu") {
    return (
      <p className="rounded-xl border border-line bg-black/5 p-3 text-center text-sm">
        {durum && "mesaj" in durum ? durum.mesaj : "Oturum süresi doldu — QR kodu tekrar okutun."}
      </p>
    );
  }

  return null;
}

function BirincilCihazKarti({
  slug,
  masaId,
  cihazId,
  anaRenk,
  pin,
}: {
  slug: string;
  masaId: string;
  cihazId: string;
  anaRenk: string;
  pin: string;
}) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const yanit = await fetch(
        `/api/m/${slug}/masa-oturum?katilQr=1&masaId=${encodeURIComponent(masaId)}&cihazId=${encodeURIComponent(cihazId)}`,
      );
      if (!yanit.ok) return;
      const veri = (await yanit.json()) as { katilUrl?: string };
      if (veri.katilUrl) {
        const url = await QRCode.toDataURL(veri.katilUrl, { width: 200, margin: 2 });
        setQrDataUrl(url);
      }
    })();
  }, [slug, masaId, cihazId]);

  return (
    <Kart anaRenk={anaRenk}>
      <p className="text-center text-sm font-semibold">Masaya katıl</p>
      <p className="mt-1 text-center text-xs text-muted">
        Arkadaşlarınız bu kodu okutsun — aynı hesaba katılırlar.
      </p>
      {qrDataUrl ? (
        <img
          src={qrDataUrl}
          alt="Masaya katıl QR kodu"
          className="mx-auto mt-3 h-[200px] w-[200px] rounded-xl border border-line bg-white p-2"
        />
      ) : (
        <p className="mt-4 text-center text-xs text-muted">QR hazırlanıyor…</p>
      )}
      <p className="mt-3 text-center text-[10px] text-muted">
        Bu kod oturum boyunca geçerlidir — masa kapanınca yenisi oluşur.
      </p>
      <KatilPinAyirici />
      <p className="text-center text-xs font-semibold uppercase tracking-wide text-muted">PIN yedek</p>
      <p className="mt-1 text-center text-2xl font-bold tabular-nums tracking-widest">{pin}</p>
      <p className="mt-1 text-center text-[11px] text-muted">QR okutamayanlar için</p>
    </Kart>
  );
}

function Kart({ anaRenk, children }: { anaRenk: string; children: React.ReactNode }) {
  return (
    <div
      className="mb-4 rounded-2xl border bg-white/95 p-4 shadow-sm"
      style={{ borderColor: anaRenk + "44" }}
    >
      {children}
    </div>
  );
}

function KatilPinAyirici() {
  return <div className="my-3 border-t border-line" />;
}