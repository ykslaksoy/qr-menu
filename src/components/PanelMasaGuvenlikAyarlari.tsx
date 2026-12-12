"use client";

import Link from "next/link";
import type { Isletme } from "@/lib/store";
import {
  VARSAYILAN_BEKLEYEN_DK,
  VARSAYILAN_HAREKETSIZLIK_SAAT,
  VARSAYILAN_ILK_SIPARIS_DK,
  VARSAYILAN_MASA_UZUN_BEKLEME_DK,
  VARSAYILAN_CAGRI_DAKIKA_LIMIT,
  VARSAYILAN_MUSTERI_CAGRI_BUTONLARI,
  ADISYON_ETIKET_ONAYLI,
  masaGuvenlikAl,
  musteriAdisyonEtiketi,
  type AdisyonEtiketPreset,
  type GuvenlikModu,
  type KdsIstasyonAtama,
  type MusteriCagriButonId,
} from "@/lib/masa-oturum-client";

type Props = {
  isletme: Isletme;
  onKaydet: (sonraki: Isletme) => void;
};

export function PanelMasaGuvenlikAyarlari({ isletme, onKaydet }: Props) {
  const g = masaGuvenlikAl(isletme);

  function patch(p: Partial<typeof g>) {
    onKaydet({
      ...isletme,
      masaGuvenlik: { ...g, ...p },
    });
  }

  return (
    <section className="rounded-2xl border border-line bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="text-lg font-semibold">Masa sipariş güvenliği</h2>
        <Link href="/panel/masa-guvenlik" className="text-sm font-semibold text-brand underline">
          Tarama / oturum günlüğü
        </Link>
      </div>
      <p className="mt-2 text-sm text-muted">
        Müşteri menüyü serbest görür; sipariş için masa oturumu gerekir. İlk onaylanan cihaz katıl QR +
        PIN paylaşır; garson talepleri panelden onaylanır.
      </p>
      <label className="mt-4 flex cursor-pointer items-center gap-3 text-sm">
        <input
          type="checkbox"
          className="h-5 w-5 rounded border-line"
          checked={g.aktif}
          onChange={(e) => patch({ aktif: e.target.checked })}
        />
        <span>Masa güvenliğini aç (garson onayı — varsayılan)</span>
      </label>

      <fieldset className="mt-4 space-y-3" disabled={!g.aktif}>
        <legend className="text-sm font-semibold">Güvenlik modu</legend>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="radio"
            name="guvenlikModu"
            checked={(g.guvenlikModu ?? "garson_onay") === "garson_onay"}
            onChange={() => patch({ guvenlikModu: "garson_onay" as GuvenlikModu })}
          />
          Garson onayı (önerilen)
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="radio"
            name="guvenlikModu"
            checked={g.guvenlikModu === "garson_onay_konum"}
            onChange={() => patch({ guvenlikModu: "garson_onay_konum" })}
          />
          Garson onayı + isteğe bağlı konum (yakınsa otomatik açılır, uzaksa garson)
        </label>

        {g.guvenlikModu === "garson_onay_konum" ? (
          <div className="grid gap-2 rounded-xl border border-line bg-black/[0.02] p-3 sm:grid-cols-3">
            <label className="text-xs">
              Enlem
              <input
                type="number"
                step="any"
                className="mt-1 w-full rounded-lg border border-line px-2 py-1.5 text-sm"
                value={g.konum?.lat ?? ""}
                onChange={(e) =>
                  patch({
                    konum: {
                      lat: Number(e.target.value),
                      lng: g.konum?.lng ?? 0,
                      metre: g.konum?.metre ?? 80,
                    },
                  })
                }
              />
            </label>
            <label className="text-xs">
              Boylam
              <input
                type="number"
                step="any"
                className="mt-1 w-full rounded-lg border border-line px-2 py-1.5 text-sm"
                value={g.konum?.lng ?? ""}
                onChange={(e) =>
                  patch({
                    konum: {
                      lat: g.konum?.lat ?? 0,
                      lng: Number(e.target.value),
                      metre: g.konum?.metre ?? 80,
                    },
                  })
                }
              />
            </label>
            <label className="text-xs">
              Yarıçap (m)
              <input
                type="number"
                className="mt-1 w-full rounded-lg border border-line px-2 py-1.5 text-sm"
                value={g.konum?.metre ?? 80}
                onChange={(e) =>
                  patch({
                    konum: {
                      lat: g.konum?.lat ?? 0,
                      lng: g.konum?.lng ?? 0,
                      metre: Number(e.target.value) || 80,
                    },
                  })
                }
              />
            </label>
          </div>
        ) : null}

        <fieldset className="mt-2 space-y-2 rounded-xl border border-line bg-black/[0.02] p-3">
          <legend className="px-1 text-sm font-semibold">KDS istasyon (kategori)</legend>
          <p className="text-xs text-muted">Mutfak ekranında ürünlerin hangi istasyona düşeceği.</p>
          <ul className="max-h-48 space-y-2 overflow-y-auto text-sm">
            {isletme.kategoriler
              .slice()
              .sort((a, b) => a.sira - b.sira)
              .map((kat) => (
                <li key={kat.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span>{kat.ad}</span>
                  <select
                    className="rounded-lg border border-line px-2 py-1 text-xs"
                    value={g.kdsKategoriIstasyon?.[kat.id] ?? ""}
                    onChange={(e) => {
                      const v = e.target.value as KdsIstasyonAtama | "";
                      const mevcut = { ...g.kdsKategoriIstasyon };
                      if (!v) delete mevcut[kat.id];
                      else mevcut[kat.id] = v;
                      patch({
                        kdsKategoriIstasyon: Object.keys(mevcut).length ? mevcut : undefined,
                      });
                    }}
                  >
                    <option value="">Otomatik (kategori adı)</option>
                    <option value="mutfak">Mutfak</option>
                    <option value="bar">Bar</option>
                    <option value="tatli">Tatlı</option>
                  </select>
                </li>
              ))}
          </ul>
        </fieldset>

        <fieldset className="mt-2 space-y-2 rounded-xl border border-line bg-black/[0.02] p-3">
          <legend className="px-1 text-sm font-semibold">Müşteri çağrı tuşları</legend>
          <p className="text-xs text-muted">Adisyon çekmecesinde görünen kısayollar.</p>
          {(
            [
              ["su", "Su"],
              ["pecete", "Peçete"],
              ["garson", "Garson gelsin"],
              ["hesap", "Hesap"],
              ["ek-malzeme", "Ek malzeme"],
            ] as const
          ).map(([id, ad]) => {
            const liste = g.musteriCagriButonlari ?? [...VARSAYILAN_MUSTERI_CAGRI_BUTONLARI];
            const secili = liste.includes(id as MusteriCagriButonId);
            return (
              <label key={id} className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={secili}
                  onChange={(e) => {
                    let sonraki = [...liste];
                    if (e.target.checked) {
                      if (!sonraki.includes(id)) sonraki.push(id);
                    } else {
                      sonraki = sonraki.filter((x) => x !== id);
                    }
                    patch({
                      musteriCagriButonlari:
                        sonraki.length > 0 ? sonraki : [...VARSAYILAN_MUSTERI_CAGRI_BUTONLARI],
                    });
                  }}
                />
                {ad}
              </label>
            );
          })}
        </fieldset>

        <fieldset className="mt-2 space-y-2 rounded-xl border border-line bg-black/[0.02] p-3">
          <legend className="px-1 text-sm font-semibold">Garson hızlı ürünler (çay evi)</legend>
          <p className="text-xs text-muted">/g masa ekranında tek dokunuşla servis — en fazla 8 ürün.</p>
          <div className="max-h-40 space-y-1 overflow-y-auto text-sm">
            {isletme.urunler
              .filter((u) => u.aktif)
              .map((u) => {
                const secili = g.hizliUrunIds?.includes(u.id) ?? false;
                return (
                  <label key={u.id} className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={secili}
                      onChange={(e) => {
                        const mevcut = g.hizliUrunIds ?? [];
                        let sonraki: string[];
                        if (e.target.checked) {
                          sonraki = mevcut.includes(u.id) ? mevcut : [...mevcut, u.id].slice(0, 8);
                        } else {
                          sonraki = mevcut.filter((id) => id !== u.id);
                        }
                        patch({ hizliUrunIds: sonraki.length ? sonraki : undefined });
                      }}
                    />
                    <span>{u.ad}</span>
                  </label>
                );
              })}
          </div>
        </fieldset>

        <fieldset className="mt-2 space-y-2 rounded-xl border border-line bg-black/[0.02] p-3">
          <legend className="px-1 text-sm font-semibold">Müşteri etiketi (alt çubuk / çekmece)</legend>
          <p className="text-xs text-muted">
            Menü ile aynı ekrandaki canlı hesap özeti. Önizleme:{" "}
            <strong>{musteriAdisyonEtiketi(g)}</strong>
          </p>
          {(["qr_menu", "adisyon", "hesabim", "siparislerim"] as const).map((key) => (
            <label key={key} className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="radio"
                name="adisyonEtiket"
                checked={(g.adisyonEtiketPreset ?? "qr_menu") === key}
                onChange={() => patch({ adisyonEtiketPreset: key, adisyonEtiketOzel: undefined })}
              />
              {ADISYON_ETIKET_ONAYLI[key]}
            </label>
          ))}
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="radio"
              name="adisyonEtiket"
              checked={g.adisyonEtiketPreset === "ozel"}
              onChange={() => patch({ adisyonEtiketPreset: "ozel" as AdisyonEtiketPreset })}
            />
            Özel metin
          </label>
          {g.adisyonEtiketPreset === "ozel" ? (
            <input
              type="text"
              maxLength={20}
              placeholder="Örn. Menüm"
              className="w-full rounded-lg border border-line px-3 py-2 text-sm"
              value={g.adisyonEtiketOzel ?? ""}
              onChange={(e) =>
                patch({ adisyonEtiketOzel: e.target.value.slice(0, 20), adisyonEtiketPreset: "ozel" })
              }
            />
          ) : null}
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs">
            Uzun bekleme haritası (dk)
            <input
              type="number"
              min={5}
              className="mt-1 w-full rounded-lg border border-line px-2 py-1.5 text-sm"
              value={g.masaUzunBeklemeDk ?? VARSAYILAN_MASA_UZUN_BEKLEME_DK}
              onChange={(e) =>
                patch({
                  masaUzunBeklemeDk: Number(e.target.value) || VARSAYILAN_MASA_UZUN_BEKLEME_DK,
                })
              }
            />
          </label>
          <label className="text-xs">
            Çağrı limiti / dk / cihaz
            <input
              type="number"
              min={1}
              max={10}
              className="mt-1 w-full rounded-lg border border-line px-2 py-1.5 text-sm"
              value={g.cagriDakikaLimit ?? VARSAYILAN_CAGRI_DAKIKA_LIMIT}
              onChange={(e) =>
                patch({ cagriDakikaLimit: Number(e.target.value) || VARSAYILAN_CAGRI_DAKIKA_LIMIT })
              }
            />
          </label>
          <label className="text-xs">
            Bekleyen talep (dk)
            <input
              type="number"
              min={1}
              className="mt-1 w-full rounded-lg border border-line px-2 py-1.5 text-sm"
              value={g.bekleyenSuresiDk ?? VARSAYILAN_BEKLEYEN_DK}
              onChange={(e) => patch({ bekleyenSuresiDk: Number(e.target.value) || VARSAYILAN_BEKLEYEN_DK })}
            />
          </label>
          <label className="text-xs">
            İlk sipariş süresi (dk)
            <input
              type="number"
              min={5}
              className="mt-1 w-full rounded-lg border border-line px-2 py-1.5 text-sm"
              value={g.ilkSiparisDk ?? VARSAYILAN_ILK_SIPARIS_DK}
              onChange={(e) => patch({ ilkSiparisDk: Number(e.target.value) || VARSAYILAN_ILK_SIPARIS_DK })}
            />
          </label>
          <label className="text-xs">
            Hareketsizlik kapat (saat)
            <input
              type="number"
              min={1}
              className="mt-1 w-full rounded-lg border border-line px-2 py-1.5 text-sm"
              value={g.hareketsizlikSaat ?? VARSAYILAN_HAREKETSIZLIK_SAAT}
              onChange={(e) =>
                patch({ hareketsizlikSaat: Number(e.target.value) || VARSAYILAN_HAREKETSIZLIK_SAAT })
              }
            />
          </label>
        </div>

        <label className="flex cursor-pointer items-center gap-3 text-sm">
          <input
            type="checkbox"
            className="h-5 w-5 rounded border-line"
            checked={Boolean(g.masaEkraniAktif)}
            onChange={(e) => patch({ masaEkraniAktif: e.target.checked })}
          />
          <span>Masa ekranı (tablet kiosk) — dönen QR</span>
        </label>
        <label className="flex cursor-pointer items-center gap-3 text-sm">
          <input
            type="checkbox"
            className="h-5 w-5 rounded border-line"
            checked={Boolean(g.donenQrOnayAtla)}
            onChange={(e) => patch({ donenQrOnayAtla: e.target.checked })}
            disabled={!g.masaEkraniAktif}
          />
          <span className={!g.masaEkraniAktif ? "opacity-50" : ""}>
            Masa ekranı dönen QR ile sipariş garson onayını atlasın
          </span>
        </label>
      </fieldset>
    </section>
  );
}
