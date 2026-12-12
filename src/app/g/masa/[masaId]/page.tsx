"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { usePersonelCanli } from "@/lib/use-personel-canli";
import { AdisyonKalemleri } from "@/components/AdisyonKalemleri";
import { GarsonPosPaneli } from "@/components/GarsonPosPaneli";
import { GarsonSerbestKalem } from "@/components/GarsonSerbestKalem";
import { GarsonUrunSecici } from "@/components/GarsonUrunSecici";
import { SesliSiparisAl } from "@/components/SesliSiparisAl";
import { AdetAltiBanner } from "@/components/AdetAltiBanner";
import { ImpersonationBanner } from "@/components/ImpersonationBanner";
import { PlanKilit } from "@/components/PlanKilit";
import { useIsletme } from "@/lib/useIsletme";
import { adisyonCanliPdfIndir, adisyonCanliPdfYazdir } from "@/lib/adisyon-baski-pdf";
import { efektifPlanId, ozellikAcikMiIsletme } from "@/lib/plan-kilit";
import type { SesliKalem } from "@/lib/sesli-siparis-parser";
import { dakikaOnce } from "@/lib/garson-istasyon";
import {
  DijitalAdisyonCubugu,
  GarsonAdisyonCekmece,
} from "@/components/DijitalAdisyonSheet";
import { GarsonHizliServis } from "@/components/GarsonHizliServis";
import { GarsonSadakatPanel } from "@/components/GarsonSadakatPanel";
import { hizliUrunleriCoz } from "@/lib/dijital-adisyon";
import { masaGuvenlikAl, masaYeniCihazMi, musteriAdisyonEtiketi } from "@/lib/masa-oturum-client";
import {
  adisyonAraToplam,
  adisyonIndirim,
  adisyonKalan,
  adisyonOdenen,
  siparisAktifMi,
  type Siparis,
  type SiparisDurum,
  type SiparisKalemi,
} from "@/lib/store";

const etiket: Record<SiparisDurum, string> = {
  yeni: "Yeni",
  mutfak: "Mutfak",
  hazir: "Hazır",
  servis: "Servis",
  iptal: "İptal",
  odendi: "Ödendi",
};

export default function GarsonMasaAdisyonPage() {
  const params = useParams();
  const masaId = String(params.masaId);
  const router = useRouter();
  const { isletme, hazir, yenile } = useIsletme();
  const [adisyonlar, setAdisyonlar] = useState<Siparis[]>([]);
  const [aktifHepsi, setAktifHepsi] = useState<Siparis[]>([]);
  const [seciliId, setSeciliId] = useState<string | null>(null);
  const [mesaj, setMesaj] = useState("");
  const [hata, setHata] = useState("");
  const [islem, setIslem] = useState(false);
  const [seciliKalemler, setSeciliKalemler] = useState<Record<string, boolean>>({});
  const [adisyonCekmece, setAdisyonCekmece] = useState(false);
  const [sadakatTelefon, setSadakatTelefon] = useState("");
  const [hedefMasaOturum, setHedefMasaOturum] = useState("");

  const masa = isletme?.masalar.find((m) => m.id === masaId);
  const adisyon = adisyonlar.find((s) => s.id === seciliId) ?? adisyonlar[0] ?? null;

  const yukle = useCallback(async () => {
    if (!isletme) return;
    const yanit = await fetch(`/api/m/${isletme.slug}/siparis`);
    if (yanit.ok) {
      const veri = await yanit.json();
      const liste = ((veri.siparisler ?? []) as Siparis[]).filter((s) => siparisAktifMi(s));
      const masaSip = liste.filter((s) => s.masaId === masaId);
      setAktifHepsi(liste);
      setAdisyonlar(masaSip);
      setSeciliId((onceki) => {
        if (onceki && masaSip.some((s) => s.id === onceki)) return onceki;
        return masaSip[0]?.id ?? null;
      });
    }
    await yenile();
  }, [isletme, masaId, yenile]);

  useEffect(() => {
    if (!isletme) return;
    yukle();
    const t = setInterval(() => {
      void yukle();
      void yenile();
    }, 4000);
    return () => clearInterval(t);
  }, [isletme, yukle, yenile]);

  usePersonelCanli({
    slug: isletme?.slug,
    enabled: Boolean(isletme),
    onOlay: (olay) => {
      if (olay.tur === "menu_guncelle" || olay.tur === "siparis") {
        void yenile();
        void yukle();
      }
    },
  });

  async function apiPatch(body: Record<string, unknown>) {
    if (!isletme || !adisyon) return false;
    setIslem(true);
    setHata("");
    const yanit = await fetch(`/api/m/${isletme.slug}/siparis`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ siparisId: adisyon.id, ...body }),
    });
    const veri = await yanit.json();
    setIslem(false);
    if (!yanit.ok) {
      setHata(veri.hata ?? "İşlem başarısız");
      return false;
    }
    await yukle();
    return true;
  }

  async function kalemleriEkle(kalemler: SiparisKalemi[] | SesliKalem[], kanal?: "ses" | "dokun") {
    if (!isletme || kalemler.length === 0) return;
    setIslem(true);
    setHata("");
    setMesaj("");

    const mapped: SiparisKalemi[] =
      "urun" in kalemler[0]!
        ? (kalemler as SesliKalem[]).map((k) => ({
            urunId: k.urun.id,
            ad: k.urun.ad,
            fiyat: k.urun.fiyat,
            adet: k.adet,
            kanal: kanal ?? "ses",
          }))
        : (kalemler as SiparisKalemi[]).map((k) => ({
            ...k,
            kanal: k.kanal ?? kanal ?? "dokun",
          }));

    const yanit = await fetch(`/api/m/${isletme.slug}/siparis`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          masaId,
          adisyonaEkle: true,
          siparisId: masaGuvenlikAl(isletme).aktif ? undefined : adisyon?.id,
          kalemler: mapped,
        }),
    });
    const veri = await yanit.json();
    setIslem(false);

    if (!yanit.ok) {
      setHata(veri.hata ?? "Adisyona eklenemedi");
      return;
    }

    setMesaj(`${mapped.length} kalem adisyona eklendi.`);
    yukle();
  }

  async function serbestKalemEkle(
    ad: string,
    fiyat: number,
    adet: number,
    ekstra?: { not?: string; istasyon?: "bar" | "mutfak" | "tatli" },
  ) {
    if (!isletme) return;
    setIslem(true);
    setHata("");
    setMesaj("");
    const yanit = await fetch(`/api/m/${isletme.slug}/siparis`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        masaId,
        siparisId: masaGuvenlikAl(isletme).aktif ? undefined : adisyon?.id,
        serbestKalem: {
          ad,
          fiyat,
          adet,
          not: ekstra?.not,
          istasyon: ekstra?.istasyon,
        },
      }),
    });
    const veri = await yanit.json();
    setIslem(false);
    if (!yanit.ok) {
      setHata(veri.hata ?? "Eklenemedi");
      return;
    }
    setMesaj(`"${ad}" adisyona eklendi.`);
    yukle();
  }

  async function durumGuncelle(durum: SiparisDurum) {
    if (durum === "iptal" && !confirm("Adisyon iptal edilsin mi? Stok iade edilir.")) return;
    const ok = await apiPatch({ durum });
    if (ok) setMesaj(`Durum: ${etiket[durum]}`);
  }

  async function posIslem(body: Record<string, unknown>) {
    const ok = await apiPatch(body);
    if (!ok) return false;
    if (body.tasi && typeof body.tasi === "object" && body.tasi && "masaId" in body.tasi) {
      const hedef = String((body.tasi as { masaId: string }).masaId);
      setMesaj("Adisyon taşındı");
      router.push(`/g/masa/${hedef}`);
    } else if (body.bol) {
      setMesaj("Adisyon bölündü");
      setSeciliKalemler({});
    } else if (body.kasa) {
      setMesaj("Kasa kaydı alındı");
    } else if (body.birlestir) {
      setMesaj("Adisyonlar birleştirildi");
    } else if (body.indirim) {
      setMesaj("İndirim uygulandı");
    }
    return true;
  }

  async function kalemIkram(urunId: string, ikram: boolean) {
    await apiPatch({ ikram: { urunId, ikram } });
  }

  async function kalemAdet(urunId: string, adet: number) {
    if (adet <= 0) {
      if (!confirm("Kalemi silmek istiyor musunuz?")) return;
      await apiPatch({ kalemSil: urunId });
      return;
    }
    await apiPatch({ kalemGuncelle: { urunId, adet } });
  }

  async function kalemSil(urunId: string) {
    if (!confirm("Kalemi silmek istiyor musunuz?")) return;
    const sip = adisyon ?? adisyonlar[0];
    if (!sip) return;
    const kalem = sip.kalemler.find((k) => (k.kalemId ?? k.urunId) === urunId || k.urunId === urunId);
    await apiPatch({ kalemSil: kalem?.kalemId ?? kalem?.urunId ?? urunId });
  }

  function pdfOpts() {
    if (!isletme || !masa || !adisyon) return null;
    const indirim = adisyonIndirim(adisyon);
    return {
      kafeAdi: isletme.kafeAdi,
      logoUrl: isletme.logoUrl,
      logoUrlBaski: isletme.logoUrlBaski,
      anaRenk: isletme.tema.anaRenk,
      masaAd: masa.ad,
      kalemler: adisyon.kalemler,
      olusturulma: adisyon.olusturulma,
      araToplam: adisyonAraToplam(adisyon),
      indirimTl: adisyon.indirimTl,
      indirimYuzde: adisyon.indirimYuzde,
      bahsis: adisyon.bahsis,
      odenen: adisyonOdenen(adisyon),
      kalan: adisyonKalan(adisyon),
      adisyonId: adisyon.id,
      // indirim tutarı PDF içinde yuzde+tl’den hesaplanır; yalnız tl verilmişse tutarı indirimTl’ye yaz
      ...(indirim > 0 && !adisyon.indirimTl && !adisyon.indirimYuzde
        ? { indirimTl: indirim }
        : {}),
    };
  }

  if (!hazir) return <p className="p-8 text-muted">Yükleniyor…</p>;
  if (!isletme) {
    return (
      <div className="sofra-mesh min-h-full p-8 text-center">
        <Link href="/giris" className="text-brand underline">
          Giriş yapın
        </Link>
      </div>
    );
  }

  if (!ozellikAcikMiIsletme(isletme, "garsonMutfak")) {
    return (
      <div className="sofra-mesh min-h-full p-8">
        <PlanKilit
          ozellik="garsonMutfak"
          mevcutPlan={efektifPlanId(isletme)}
          baslik="Dijital adisyon kilitli"
          tamSayfa
        />
      </div>
    );
  }

  if (!masa) {
    return (
      <div className="sofra-mesh min-h-full p-8 text-center">
        <p className="text-muted">Masa bulunamadı.</p>
        <Link href="/g" className="mt-4 inline-block text-brand underline">
          Masalara dön
        </Link>
      </div>
    );
  }

  const aktifUrunler = isletme.urunler.filter((u) => u.aktif);
  const pdfVeri = pdfOpts();
  const masaGuv = masaGuvenlikAl(isletme).aktif;
  const itirazKalemler =
    adisyonlar.flatMap((s) =>
      s.kalemler
        .filter((k) => k.itiraz?.acik)
        .map((k) => ({ siparisId: s.id, kalemId: k.kalemId ?? k.urunId, ad: k.ad })),
    ) ?? [];

  async function itirazKapat(siparisId: string, kalemId: string) {
    if (!isletme) return;
    await fetch(`/api/m/${isletme.slug}/adisyon`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ siparisId, kalemId, itirazKapat: true }),
    });
    await yukle();
  }
  const yeniCihaz =
    adisyon?.kaynakCihazId && masaYeniCihazMi(isletme, masaId, adisyon.kaynakCihazId);

  async function masaOturumIslem(islem: string, hedefMasaId?: string) {
    if (!isletme) return;
    const yanit = await fetch(`/api/m/${isletme.slug}/masa-oturum`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ islem, masaId, hedefMasaId }),
    });
    if (!yanit.ok) {
      const veri = (await yanit.json()) as { hata?: string };
      setHata(veri.hata ?? "İşlem başarısız");
      return;
    }
    if (hedefMasaId && (islem === "masa-tasi" || islem === "masa-birlestir")) {
      router.push(`/g/masa/${hedefMasaId}`);
      return;
    }
    await yukle();
  }

  const masaToplam = adisyonlar.reduce((a, s) => a + adisyonKalan(s), 0);
  const musteriEtiket = musteriAdisyonEtiketi(masaGuvenlikAl(isletme));
  const hizliUrunler = hizliUrunleriCoz(isletme);
  const sonHizli = adisyonlar
    .filter((s) => s.hizliServis)
    .sort((a, b) => b.olusturulma - a.olusturulma)[0] ?? null;

  return (
    <div className="sofra-mesh min-h-full pb-28">
      <ImpersonationBanner />
      <AdetAltiBanner isletme={isletme} compact />
      <header className="border-b border-line bg-card px-4 py-3">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-2">
          <div>
            <Link href="/g" className="text-xs text-brand underline">
              ← Masalar
            </Link>
            <p className="text-xs uppercase tracking-wide text-muted">Masa · menü ve adisyon</p>
            <h1 className="font-[family-name:var(--font-baslik)] text-xl font-semibold">{masa.ad}</h1>
            {yeniCihaz ? (
              <span className="mt-1 inline-block rounded-full bg-amber-200 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-950">
                Yeni cihaz
              </span>
            ) : null}
          </div>
        </div>
        {masaGuv ? (
          <div className="mx-auto mt-3 flex max-w-lg flex-wrap gap-2">
            <button
              type="button"
              className="rounded-full border border-line px-3 py-1 text-xs font-semibold"
              onClick={() => void masaOturumIslem("hesap-yeniden-ac")}
            >
              Siparişe yeniden aç
            </button>
            <button
              type="button"
              className="rounded-full bg-stone-800 px-3 py-1 text-xs font-semibold text-white"
              onClick={() => {
                if (confirm("Masa boşaltılsın mı? Tüm oturum kodları geçersiz olur.")) {
                  void masaOturumIslem("garson-kapat");
                }
              }}
            >
              Masayı boşalt
            </button>
            {yeniCihaz && adisyon?.kaynakCihazId ? (
              <button
                type="button"
                className="rounded-full border border-amber-400 px-3 py-1 text-xs font-semibold text-amber-900"
                onClick={() =>
                  void fetch(`/api/m/${isletme.slug}/masa-oturum`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      islem: "yeni-cihaz-temizle",
                      masaId,
                      cihazId: adisyon.kaynakCihazId,
                    }),
                  }).then(() => yukle())
                }
              >
                Yeni cihaz rozeti kaldır
              </button>
            ) : null}
            <div className="flex w-full flex-wrap items-center gap-2 border-t border-line pt-2">
              <select
                value={hedefMasaOturum}
                onChange={(e) => setHedefMasaOturum(e.target.value)}
                className="min-w-0 flex-1 rounded-full border border-line px-3 py-1.5 text-xs"
              >
                <option value="">Hedef masa (oturum taşı)</option>
                {isletme.masalar
                  .filter((m) => m.id !== masaId)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.ad}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                disabled={!hedefMasaOturum}
                className="rounded-full bg-brand px-3 py-1 text-xs font-semibold text-white disabled:opacity-40"
                onClick={() => void masaOturumIslem("masa-tasi", hedefMasaOturum)}
              >
                Taşı
              </button>
              <button
                type="button"
                disabled={!hedefMasaOturum}
                className="rounded-full border border-brand px-3 py-1 text-xs font-semibold text-brand disabled:opacity-40"
                onClick={() => {
                  if (!confirm("Kaynak masa birleştirilip boşalacak — emin misiniz?")) return;
                  void masaOturumIslem("masa-birlestir", hedefMasaOturum);
                }}
              >
                Birleştir
              </button>
            </div>
          </div>
        ) : null}
      </header>

      <main className="mx-auto max-w-lg space-y-4 px-4 py-6">
        <GarsonHizliServis
          urunler={hizliUrunler}
          slug={isletme.slug}
          masaId={masaId}
          disabled={islem}
          sonHizli={sonHizli}
          onTamam={() => void yukle()}
        />
        <GarsonUrunSecici
          slug={isletme.slug}
          kategoriler={isletme.kategoriler}
          urunler={aktifUrunler}
          disabled={islem}
          onMenuYenile={() => void yenile()}
          onEkle={(kalemler) => kalemleriEkle(kalemler, "dokun")}
        />

        <SesliSiparisAl
          urunler={aktifUrunler}
          disabled={islem}
          onOnayla={(kalemler) => kalemleriEkle(kalemler, "ses")}
        />

        <GarsonSerbestKalem disabled={islem} onEkle={serbestKalemEkle} />

        {hata ? <p className="text-sm text-red-700">{hata}</p> : null}
        {mesaj ? <p className="text-sm text-emerald-700">{mesaj}</p> : null}
      </main>

      <DijitalAdisyonCubugu
        turSayisi={adisyonlar.length}
        toplam={masaToplam}
        etiket={musteriEtiket}
        anaRenk={isletme.tema.anaRenk}
        altSatir={
          itirazKalemler.length > 0
            ? `${itirazKalemler.length} müşteri itirazı — dokunun`
            : "Kasa ve sipariş turları"
        }
        onAc={() => setAdisyonCekmece(true)}
      />

      <GarsonAdisyonCekmece
        acik={adisyonCekmece}
        onKapat={() => setAdisyonCekmece(false)}
        baslik={`${musteriEtiket} · ${masa.ad}`}
      >
        {itirazKalemler.length > 0 ? (
          <section className="mb-4 rounded-2xl border-2 border-amber-400 bg-amber-50 p-4">
            <h2 className="font-semibold text-amber-950">Müşteri itirazı</h2>
            <ul className="mt-2 space-y-2 text-sm">
              {itirazKalemler.map((k) => (
                <li
                  key={`${k.siparisId}-${k.kalemId}`}
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <span>{k.ad}</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold"
                      onClick={() => void itirazKapat(k.siparisId, k.kalemId)}
                    >
                      İtirazı kapat
                    </button>
                    <button
                      type="button"
                      className="rounded-full bg-red-700 px-3 py-1 text-xs font-semibold text-white"
                      onClick={() => {
                        setSeciliId(k.siparisId);
                        void kalemSil(k.kalemId);
                      }}
                    >
                      Kalemi iptal
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <section className="rounded-2xl border border-line bg-card p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">
              {masaGuv ? "Sipariş turları" : "Açık adisyon"}
            </h2>
            {adisyon ? (
              <span className="rounded-full bg-brand/10 px-2 py-0.5 text-xs font-medium text-brand-dark">
                {etiket[adisyon.durum]}
              </span>
            ) : (
              <span className="text-xs text-muted">Henüz sipariş yok</span>
            )}
          </div>

          {adisyonlar.length > 1 ? (
            <div className="mt-3 flex gap-1.5 overflow-x-auto">
              {adisyonlar.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setSeciliId(s.id);
                    setSeciliKalemler({});
                  }}
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                    s.id === adisyon?.id ? "bg-brand text-white" : "border border-line"
                  }`}
                >
                  Tur {i + 1} · {new Date(s.olusturulma).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })} · {etiket[s.durum]}
                </button>
              ))}
            </div>
          ) : null}

          {adisyon ? (
            <>
              <AdisyonKalemleri
                adisyon={adisyon}
                disabled={islem}
                onAdetDegistir={kalemAdet}
                onSil={kalemSil}
                onIkram={kalemIkram}
                secili={seciliKalemler}
                onSecim={(id, v) => setSeciliKalemler((p) => ({ ...p, [id]: v }))}
              />

              <div className="mt-4 flex flex-wrap gap-2">
                {adisyon.durum === "yeni" ? (
                  <button
                    type="button"
                    disabled={islem}
                    onClick={() => durumGuncelle("mutfak")}
                    className="rounded-full bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                  >
                    Mutfağa gönder
                  </button>
                ) : null}
                {adisyon.durum === "hazir" ? (
                  <button
                    type="button"
                    disabled={islem}
                    onClick={() => durumGuncelle("servis")}
                    className="rounded-full bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                  >
                    Servis edildi
                  </button>
                ) : null}
                {pdfVeri ? (
                  <>
                    <button
                      type="button"
                      disabled={islem}
                      onClick={() => adisyonCanliPdfIndir(pdfVeri)}
                      className="rounded-full border border-line px-4 py-2 text-sm disabled:opacity-50"
                    >
                      PDF indir
                    </button>
                    <button
                      type="button"
                      disabled={islem}
                      onClick={() => adisyonCanliPdfYazdir(pdfVeri)}
                      className="rounded-full border border-line px-4 py-2 text-sm disabled:opacity-50"
                    >
                      Yazdır
                    </button>
                  </>
                ) : null}
                <button
                  type="button"
                  disabled={islem}
                  onClick={() => durumGuncelle("iptal")}
                  className="rounded-full border border-red-300 px-4 py-2 text-sm text-red-700 disabled:opacity-50"
                >
                  İptal et
                </button>
              </div>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted">
              QR siparişi yoksa menüden, sesle veya yazarak ilk kalemi ekleyin.
            </p>
          )}
        </section>

        {adisyon ? (
          <>
            <GarsonSadakatPanel
              slug={isletme.slug}
              isletme={isletme}
              masaId={masaId}
              siparisId={adisyon.id}
              disabled={islem}
              sadakatTelefon={sadakatTelefon}
              onTelefonDegisti={setSadakatTelefon}
              onHediye={() => void yukle()}
            />
            <GarsonPosPaneli
              adisyon={adisyon}
              masalar={isletme.masalar}
              digerAdisyonlar={aktifHepsi.filter((s) => s.id !== adisyon.id)}
              disabled={islem}
              seciliKalemler={seciliKalemler}
              onIslem={posIslem}
              sadakatTelefon={sadakatTelefon}
            />
          </>
        ) : null}
      </GarsonAdisyonCekmece>
    </div>
  );
}
