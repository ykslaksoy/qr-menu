"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useIsletme } from "@/lib/useIsletme";
import { ozellikAcikMi, efektifPlanId, type OzellikId } from "@/lib/plan-kilit";
import type { PlanId } from "@/lib/store";

type NavLinkT = {
  href: string;
  label: string;
  tam?: boolean;
  ozellik?: OzellikId;
};

const NAV_GRUPLAR: { baslik: string; links: NavLinkT[] }[] = [
  {
    baslik: "Sipariş & menü",
    links: [
      { href: "/panel", label: "Özet", tam: true },
      { href: "/panel/kurulum", label: "Kurulum" },
      { href: "/panel/menu", label: "Menü" },
      { href: "/panel/veri-girisi", label: "Veri girişi" },
      { href: "/panel/dokumanlar", label: "Dökümanlar" },
      { href: "/panel/anlik-kampanya", label: "Anlık kampanya" },
      { href: "/panel/sofra-farki", label: "Sofra farkı" },
    ],
  },
  {
    baslik: "Masalar",
    links: [
      { href: "/panel/masalar", label: "Masalar / QR" },
      { href: "/panel/salon-plani", label: "Salon planı" },
    ],
  },
  {
    baslik: "İşletme",
    links: [
      { href: "/panel/ayarlar", label: "Ayarlar" },
      { href: "/panel/stok", label: "Stok", ozellik: "stok" },
      { href: "/panel/rapor", label: "Raporlar", ozellik: "analitik" },
      { href: "/panel/sadakat", label: "Sadakat" },
      { href: "/panel/rakip-analizi/monu", label: "Rakip: MONU" },
    ],
  },
  {
    baslik: "Hesap",
    links: [
      { href: "/panel/personel", label: "Personel" },
      { href: "/panel/abonelik", label: "Abonelik" },
    ],
  },
];

const MOBIL_HIZLI: NavLinkT[] = [
  { href: "/panel", label: "Özet", tam: true },
  { href: "/panel/menu", label: "Menü" },
  { href: "/panel/masalar", label: "Masalar" },
];

const TUM_LINKLER: NavLinkT[] = NAV_GRUPLAR.flatMap((g) => g.links);

function linkAktif(pathname: string, l: NavLinkT): boolean {
  return l.tam ? pathname === l.href : pathname === l.href || pathname.startsWith(l.href + "/");
}

function aktifSayfaAdi(pathname: string): string {
  for (const l of TUM_LINKLER) {
    if (linkAktif(pathname, l)) return l.label;
  }
  return "Panel";
}

function NavChip({
  l,
  pathname,
  planId,
  onNavigate,
}: {
  l: NavLinkT;
  pathname: string;
  planId: PlanId;
  onNavigate?: () => void;
}) {
  const aktif = linkAktif(pathname, l);
  const kilitli = l.ozellik ? !ozellikAcikMi(planId, l.ozellik) : false;
  return (
    <Link
      href={l.href}
      onClick={onNavigate}
      className={`rounded-full px-3 py-1.5 ${
        aktif ? "bg-brand text-white" : "text-foreground/80 hover:bg-line/60"
      } ${kilitli ? "opacity-70" : ""}`}
      title={kilitli ? "Plan yükseltme gerekli" : undefined}
    >
      {kilitli ? "🔒 " : ""}
      {l.label}
    </Link>
  );
}

export function PanelNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { isletme, oturumlu, platformAdmin, modEtiket, modSecenekleri } = useIsletme();
  const planId = isletme ? efektifPlanId(isletme) : "ucretsiz";
  const modDegisebilir = modSecenekleri.length > 1;
  const [menuAcik, setMenuAcik] = useState(false);

  const sayfaAdi = useMemo(() => aktifSayfaAdi(pathname), [pathname]);

  useEffect(() => {
    setMenuAcik(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuAcik) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [menuAcik]);

  async function cikis() {
    await fetch("/api/auth", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "cikis" }),
    });
    router.push("/giris");
  }

  function menuKapat() {
    setMenuAcik(false);
  }

  return (
    <header className="border-b border-line bg-card">
      <div className="mx-auto max-w-6xl px-4 py-2 md:py-3">
        <div className="flex items-center justify-between gap-2 md:hidden">
          <Link
            href="/panel"
            className="shrink-0 font-[family-name:var(--font-baslik)] text-lg font-semibold text-brand-dark"
          >
            Sofra
          </Link>
          <p className="min-w-0 flex-1 truncate text-center text-sm font-medium">{sayfaAdi}</p>
          <button
            type="button"
            aria-expanded={menuAcik}
            aria-label={menuAcik ? "Menüyü kapat" : "Menüyü aç"}
            onClick={() => setMenuAcik((o) => !o)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-card hover:border-brand/40"
          >
            <span className="sr-only">Menü</span>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
              {menuAcik ? (
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>

        {isletme ? (
          <div className="mt-1 flex items-center gap-2 text-xs text-muted md:mt-0 md:hidden">
            {isletme.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={isletme.logoUrl} alt="" className="h-5 w-5 rounded object-contain" />
            ) : null}
            <span className="truncate">{isletme.kafeAdi}</span>
            {modEtiket ? (
              <span className="shrink-0 rounded-full bg-line/50 px-2 py-0.5">{modEtiket}</span>
            ) : null}
          </div>
        ) : null}

        <nav className="mt-2 flex gap-1 overflow-x-auto pb-0.5 text-xs md:hidden">
          {MOBIL_HIZLI.map((l) => (
            <NavChip key={l.href} l={l} pathname={pathname} planId={planId} />
          ))}
        </nav>

        <div className="hidden flex-wrap items-center justify-between gap-3 md:flex">
          <div className="flex items-center gap-3">
            <Link href="/panel" className="font-[family-name:var(--font-baslik)] text-xl font-semibold text-brand-dark">
              Sofra
            </Link>
            {isletme ? (
              <span className="inline-flex items-center gap-2 text-sm text-muted">
                {isletme.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={isletme.logoUrl} alt="" className="h-6 w-6 rounded object-contain" />
                ) : null}
                {isletme.kafeAdi}
              </span>
            ) : (
              <span className="text-sm text-muted">Şube yönetici</span>
            )}
            {modEtiket ? (
              <span className="rounded-full bg-line/50 px-2 py-0.5 text-xs text-muted">{modEtiket}</span>
            ) : null}
          </div>
          <nav className="flex flex-wrap gap-1 text-sm">
            {TUM_LINKLER.map((l) => (
              <NavChip key={l.href} l={l} pathname={pathname} planId={planId} />
            ))}
            {modDegisebilir ? (
              <Link
                href="/mod"
                className="rounded-full border border-line px-3 py-1.5 hover:border-brand/40"
              >
                Mod değiştir
              </Link>
            ) : null}
            {platformAdmin ? (
              <Link
                href="/admin"
                className="rounded-full border border-violet-300 bg-violet-50 px-3 py-1.5 text-violet-900 hover:border-violet-400"
              >
                Admin
              </Link>
            ) : null}
            {isletme ? (
              <Link
                href={`/m/${isletme.slug}?masa=1&siparis=1`}
                className="rounded-full border border-line px-3 py-1.5 hover:border-brand/40"
              >
                Müşteri menüsü
              </Link>
            ) : null}
            {oturumlu ? (
              <button
                type="button"
                onClick={cikis}
                className="rounded-full border border-line px-3 py-1.5 hover:border-brand/40"
              >
                Çıkış
              </button>
            ) : (
              <Link href="/giris" className="rounded-full border border-line px-3 py-1.5 hover:border-brand/40">
                Giriş
              </Link>
            )}
          </nav>
        </div>
      </div>

      {menuAcik ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label="Menüyü kapat"
            onClick={menuKapat}
          />
          <aside className="absolute right-0 top-0 flex h-full w-[min(100%,20rem)] flex-col bg-card shadow-xl">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <p className="font-medium">Panel menüsü</p>
              <button
                type="button"
                onClick={menuKapat}
                className="rounded-full p-2 hover:bg-line/60"
                aria-label="Kapat"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-3">
              {NAV_GRUPLAR.map((grup) => (
                <div key={grup.baslik} className="mb-4">
                  <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wide text-muted">
                    {grup.baslik}
                  </p>
                  <ul className="space-y-0.5">
                    {grup.links.map((l) => {
                      const aktif = linkAktif(pathname, l);
                      const kilitli = l.ozellik ? !ozellikAcikMi(planId, l.ozellik) : false;
                      return (
                        <li key={l.href}>
                          <Link
                            href={l.href}
                            onClick={menuKapat}
                            className={`block rounded-xl px-3 py-2.5 text-sm ${
                              aktif ? "bg-brand/10 font-medium text-brand-dark" : "hover:bg-line/50"
                            } ${kilitli ? "opacity-70" : ""}`}
                          >
                            {kilitli ? "🔒 " : ""}
                            {l.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
            <div className="space-y-1 border-t border-line p-3 text-sm">
              {modDegisebilir ? (
                <Link
                  href="/mod"
                  onClick={menuKapat}
                  className="block rounded-xl px-3 py-2 hover:bg-line/50"
                >
                  Mod değiştir
                </Link>
              ) : null}
              {platformAdmin ? (
                <Link
                  href="/admin"
                  onClick={menuKapat}
                  className="block rounded-xl px-3 py-2 text-violet-900 hover:bg-violet-50"
                >
                  Admin
                </Link>
              ) : null}
              {isletme ? (
                <Link
                  href={`/m/${isletme.slug}?masa=1&siparis=1`}
                  onClick={menuKapat}
                  className="block rounded-xl px-3 py-2 hover:bg-line/50"
                >
                  Müşteri menüsü
                </Link>
              ) : null}
              {oturumlu ? (
                <button
                  type="button"
                  onClick={() => {
                    menuKapat();
                    void cikis();
                  }}
                  className="block w-full rounded-xl px-3 py-2 text-left hover:bg-line/50"
                >
                  Çıkış
                </button>
              ) : (
                <Link href="/giris" onClick={menuKapat} className="block rounded-xl px-3 py-2 hover:bg-line/50">
                  Giriş
                </Link>
              )}
            </div>
          </aside>
        </div>
      ) : null}
    </header>
  );
}