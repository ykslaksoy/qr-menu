"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useIsletme } from "@/lib/useIsletme";
import { PERSONEL_ROL_ETIKET, PERSONEL_ROL_SECENEKLERI } from "@/lib/personel";
import type { IsletmeRol } from "@prisma/client";

type PersonelSatir = {
  uyeId: string;
  userId: string;
  ad: string;
  email: string;
  rol: IsletmeRol;
  rolEtiket: string;
  aktif: boolean;
  sorumluMasaSayisi: number;
};

type FormMod = "ekle" | "duzenle" | null;

export function PanelPersonelYonetimi() {
  const { platformAdmin } = useIsletme();
  const [personeller, setPersoneller] = useState<PersonelSatir[]>([]);
  const [sahipEmail, setSahipEmail] = useState<string | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState("");
  const [mesaj, setMesaj] = useState("");
  const [formMod, setFormMod] = useState<FormMod>(null);
  const [secili, setSecili] = useState<PersonelSatir | null>(null);
  const [ad, setAd] = useState("");
  const [email, setEmail] = useState("");
  const [sifre, setSifre] = useState("");
  const [rol, setRol] = useState<IsletmeRol>("GARSON");
  const [kaydediyor, setKaydediyor] = useState(false);
  const [sifreSifirla, setSifreSifirla] = useState(false);

  const yukle = useCallback(async () => {
    setYukleniyor(true);
    setHata("");
    try {
      const r = await fetch("/api/panel/personel", { credentials: "include" });
      const veri = await r.json();
      if (!r.ok) throw new Error(veri.hata ?? "Liste alınamadı");
      setPersoneller(veri.personeller ?? []);
      setSahipEmail(veri.sahip?.email ?? null);
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Hata");
    } finally {
      setYukleniyor(false);
    }
  }, []);

  useEffect(() => {
    void yukle();
  }, [yukle]);

  function formKapat() {
    setFormMod(null);
    setSecili(null);
    setAd("");
    setEmail("");
    setSifre("");
    setRol("GARSON");
    setSifreSifirla(false);
  }

  function ekleAc() {
    formKapat();
    setFormMod("ekle");
  }

  function duzenleAc(p: PersonelSatir) {
    setFormMod("duzenle");
    setSecili(p);
    setAd(p.ad);
    setEmail(p.email);
    setRol(p.rol);
    setSifre("");
    setSifreSifirla(false);
  }

  async function kaydet(e: React.FormEvent) {
    e.preventDefault();
    setKaydediyor(true);
    setHata("");
    setMesaj("");
    try {
      if (formMod === "ekle") {
        const r = await fetch("/api/panel/personel", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ad, email, sifre, rol }),
        });
        const veri = await r.json();
        if (!r.ok) throw new Error(veri.hata ?? "Eklenemedi");
        setMesaj(`${ad} eklendi. Giriş: ${email}`);
        formKapat();
        await yukle();
      } else if (formMod === "duzenle" && secili) {
        const govde: { ad: string; rol: IsletmeRol; sifre?: string; aktif?: boolean } = {
          ad,
          rol,
        };
        if (sifreSifirla && sifre) govde.sifre = sifre;
        const r = await fetch(`/api/panel/personel/${secili.uyeId}`, {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(govde),
        });
        const veri = await r.json();
        if (!r.ok) throw new Error(veri.hata ?? "Kaydedilemedi");
        if (veri.yeniSifre) setMesaj(`Yeni şifre kaydedildi (${secili.email}).`);
        else setMesaj("Personel güncellendi.");
        formKapat();
        await yukle();
      }
    } catch (err) {
      setHata(err instanceof Error ? err.message : "Hata");
    } finally {
      setKaydediyor(false);
    }
  }

  async function pasifYap(p: PersonelSatir) {
    if (!confirm(`${p.ad} pasif yapılsın mı? Sorumlu masaları boşalır; giriş yapamaz.`)) return;
    setHata("");
    const r = await fetch(`/api/panel/personel/${p.uyeId}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ aktif: false, ad: p.ad, rol: p.rol }),
    });
    const veri = await r.json();
    if (!r.ok) {
      setHata(veri.hata ?? "İşlem başarısız");
      return;
    }
    setMesaj(`${p.ad} pasif.`);
    await yukle();
  }

  async function aktifYap(p: PersonelSatir) {
    const r = await fetch(`/api/panel/personel/${p.uyeId}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ aktif: true, ad: p.ad, rol: p.rol }),
    });
    const veri = await r.json();
    if (!r.ok) {
      setHata(veri.hata ?? "İşlem başarısız");
      return;
    }
    setMesaj(`${p.ad} tekrar aktif.`);
    await yukle();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-baslik)] text-2xl font-semibold sm:text-3xl">Personel</h1>
          <p className="mt-1 text-sm text-muted">
            Garson, mutfak ve yönetici hesapları. Giriş için e-posta ve şifre kullanılır.
          </p>
          {sahipEmail ? (
            <p className="mt-2 text-xs text-muted">
              İşletme sahibi hesabı: <span className="font-medium text-foreground/80">{sahipEmail}</span>
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={ekleAc}
          className="rounded-full bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-95"
        >
          Personel ekle
        </button>
      </div>

      {hata ? <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800">{hata}</p> : null}
      {mesaj ? (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-900">{mesaj}</p>
      ) : null}

      {formMod ? (
        <form
          onSubmit={kaydet}
          className="rounded-2xl border border-brand/30 bg-card p-4 shadow-sm sm:p-5"
        >
          <h2 className="font-semibold">{formMod === "ekle" ? "Yeni personel" : "Personeli düzenle"}</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="text-muted">Ad soyad</span>
              <input
                required
                value={ad}
                onChange={(e) => setAd(e.target.value)}
                className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                placeholder="Örn. Ayşe Yılmaz"
              />
            </label>
            <label className="block text-sm">
              <span className="text-muted">Rol</span>
              <select
                value={rol}
                onChange={(e) => setRol(e.target.value as IsletmeRol)}
                className="mt-1 w-full rounded-xl border border-line px-3 py-2"
              >
                {PERSONEL_ROL_SECENEKLERI.map((r) => (
                  <option key={r} value={r}>
                    {PERSONEL_ROL_ETIKET[r]}
                  </option>
                ))}
              </select>
            </label>
            {formMod === "ekle" ? (
              <>
                <label className="block text-sm sm:col-span-2">
                  <span className="text-muted">E-posta (giriş)</span>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                    placeholder="garson@sizinkafe.com"
                  />
                </label>
                <label className="block text-sm sm:col-span-2">
                  <span className="text-muted">Şifre (en az 6 karakter)</span>
                  <input
                    required
                    type="password"
                    minLength={6}
                    value={sifre}
                    onChange={(e) => setSifre(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                    autoComplete="new-password"
                  />
                </label>
              </>
            ) : (
              <div className="sm:col-span-2 text-sm text-muted">
                Giriş e-postası: <span className="font-medium text-foreground/90">{email}</span>
                <label className="mt-3 flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={sifreSifirla}
                    onChange={(e) => setSifreSifirla(e.target.checked)}
                  />
                  Şifreyi sıfırla
                </label>
                {sifreSifirla ? (
                  <input
                    type="password"
                    minLength={6}
                    value={sifre}
                    onChange={(e) => setSifre(e.target.value)}
                    className="mt-2 w-full rounded-xl border border-line px-3 py-2"
                    placeholder="Yeni şifre"
                    autoComplete="new-password"
                  />
                ) : null}
              </div>
            )}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={kaydediyor}
              className="rounded-full bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {kaydediyor ? "Kaydediliyor…" : "Kaydet"}
            </button>
            <button
              type="button"
              onClick={formKapat}
              className="rounded-full border border-line px-4 py-2 text-sm hover:border-brand/40"
            >
              İptal
            </button>
          </div>
        </form>
      ) : null}

      {yukleniyor ? (
        <p className="text-sm text-muted">Yükleniyor…</p>
      ) : personeller.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
          Henüz personel yok. Garson veya mutfak eklemek için &quot;Personel ekle&quot;ye basın.
        </p>
      ) : (
        <ul className="space-y-2">
          {personeller.map((p) => (
            <li
              key={p.uyeId}
              className={`rounded-2xl border bg-card p-4 ${p.aktif ? "border-line" : "border-line/60 opacity-75"}`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{p.ad}</p>
                    <span className="rounded-full bg-line/50 px-2 py-0.5 text-xs">{p.rolEtiket}</span>
                    {!p.aktif ? (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">Pasif</span>
                    ) : (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800">Aktif</span>
                    )}
                  </div>
                  <p className="mt-1 truncate text-sm text-muted">{p.email}</p>
                  {p.rol === "GARSON" ? (
                    <p className="mt-1 text-xs text-muted">Sorumlu masa: {p.sorumluMasaSayisi}</p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => duzenleAc(p)}
                    className="rounded-full border border-line px-3 py-1.5 text-sm hover:border-brand/40"
                  >
                    Düzenle
                  </button>
                  {p.aktif ? (
                    <button
                      type="button"
                      onClick={() => void pasifYap(p)}
                      className="rounded-full border border-amber-200 px-3 py-1.5 text-sm text-amber-900 hover:bg-amber-50"
                    >
                      Pasife al
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void aktifYap(p)}
                      className="rounded-full border border-emerald-200 px-3 py-1.5 text-sm text-emerald-900 hover:bg-emerald-50"
                    >
                      Aktif et
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="text-sm">
        <Link href="/mod" className="text-brand underline">
          Ekran modu değiştir →
        </Link>
      </p>

      <PanelPersonelDemoTeknik platformAdmin={platformAdmin} />
    </div>
  );
}

function PanelPersonelDemoTeknik({ platformAdmin }: { platformAdmin: boolean }) {
  if (!platformAdmin) {
    return (
      <details className="rounded-2xl border border-line/80 bg-card/60">
        <summary className="cursor-pointer px-4 py-3 text-sm font-medium">Demo ve teknik</summary>
        <div className="border-t border-line/60 px-4 py-4 text-sm text-muted">
          <p>Demo hesaplar ve rol matrisi yalnızca platform yöneticisinde görünür.</p>
        </div>
      </details>
    );
  }

  const ROLLER = ["yonetici", "garson", "mutfak"] as const;
  const DEMO_LINK: Record<(typeof ROLLER)[number], string> = {
    yonetici: "/api/auth/demo/yonetici",
    garson: "/api/auth/demo/garson",
    mutfak: "/api/auth/demo/mutfak",
  };

  return (
    <details className="rounded-2xl border border-line/80 bg-card/60">
      <summary className="cursor-pointer px-4 py-3 text-sm font-medium">Demo ve teknik</summary>
      <div className="space-y-4 border-t border-line/60 px-4 py-4 text-sm">
        <p className="text-muted">
          SuperQR #20 — hızlı demo giriş (şifre <code className="rounded bg-line/50 px-1">demo1234</code>).
        </p>
        <ul className="grid gap-2 sm:grid-cols-3">
          {ROLLER.map((rol) => (
            <li key={rol} className="rounded-xl border border-line/70 p-3">
              <Link href={DEMO_LINK[rol]} className="font-medium text-brand underline">
                Demo {rol}
              </Link>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted font-mono">
          IsletmeUye · roller GARSON | MUTFAK | YONETICI · /api/panel/personel
        </p>
      </div>
    </details>
  );
}