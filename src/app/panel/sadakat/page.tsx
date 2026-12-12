"use client";

import { useMemo } from "react";
import { useIsletme } from "@/lib/useIsletme";
import { idUret, type Urun } from "@/lib/store";
import {
  gununHediyeleriAktif,
  istanbulGun,
  varsayilanSadakatAyarlari,
  type SadakatKampanya,
} from "@/lib/sadakat";

export default function PanelSadakatPage() {
  const { isletme, kaydet } = useIsletme();
  const s = useMemo(
    () => ({ ...varsayilanSadakatAyarlari(), ...isletme?.sadakat }),
    [isletme?.sadakat],
  );

  if (!isletme) return null;

  const aktifUrunler = isletme.urunler.filter((u) => u.aktif);
  const gununIds = gununHediyeleriAktif(isletme);

  function patchSadakat(p: Partial<typeof s>) {
    if (!isletme) return;
    kaydet({ ...isletme, sadakat: { ...s, ...p } });
  }

  function hediyeUrunSec(id: string) {
    patchSadakat({ varsayilanHediyeUrunId: id });
  }

  function sayilanToggle(urunId: string) {
    const allIds = aktifUrunler.map((u) => u.id);
    let mevcut = s.sayilanUrunIds;
    if (!mevcut?.length) mevcut = allIds;
    const yeni = mevcut.includes(urunId)
      ? mevcut.filter((x) => x !== urunId)
      : [...mevcut, urunId];
    patchSadakat({ sayilanUrunIds: yeni.length >= allIds.length ? [] : yeni });
  }

  function gununToggle(urunId: string) {
    const yeni = gununIds.includes(urunId)
      ? gununIds.filter((x) => x !== urunId)
      : [...gununIds, urunId];
    patchSadakat({
      gununHediyeUrunIds: yeni.length ? yeni : undefined,
      gununHediyeGun: yeni.length ? istanbulGun() : undefined,
    });
  }

  function kampanyaEkle() {
    const k: SadakatKampanya = {
      id: idUret("sadakat"),
      ad: "Yeni kampanya",
      aktif: true,
      varsayilanHediyeUrunId: s.varsayilanHediyeUrunId,
      damgaSayisi: s.damgaSayisi,
    };
    patchSadakat({ kampanyalar: [...(s.kampanyalar ?? []), k] });
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-[family-name:var(--font-baslik)] text-3xl font-semibold">Sadakat</h1>
        <p className="mt-1 text-muted">
          Damga kartı, hediye ürün ve günün hediyesi. Kapatınca birikimler korunur.
        </p>
      </div>

      <section className="rounded-2xl border border-line bg-card p-5">
        <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold">
          <input
            type="checkbox"
            className="h-5 w-5"
            checked={s.aktif}
            onChange={(e) => patchSadakat({ aktif: e.target.checked })}
          />
          Sadakat programını aç
        </label>
        <p className="mt-2 text-sm text-muted">
          Üyeler ödeme sonrası damga kazanır. Kural değişiklikleri yalnızca sonraki damgalar için geçerlidir.
        </p>
      </section>

      <section className="rounded-2xl border border-line bg-card p-5 space-y-4">
        <h2 className="font-semibold">Hediye ve oran</h2>
        <label className="block text-sm">
          Kaç damgada bir hediye?
          <input
            type="number"
            min={1}
            className="mt-1 w-24 rounded-xl border border-line px-3 py-2"
            value={s.damgaSayisi}
            onChange={(e) => patchSadakat({ damgaSayisi: Math.max(1, Number(e.target.value) || 10) })}
          />
        </label>
        <UrunSec
          urunler={aktifUrunler}
          secili={s.varsayilanHediyeUrunId}
          etiket="Varsayılan hediye ürün"
          onSec={hediyeUrunSec}
        />
        <div className="mt-4">
          <p className="text-sm font-semibold">Hangi ürünler damga sayılsın?</p>
          <p className="text-xs text-muted">Boş bırakırsanız ikram hariç tüm ürünler sayılır.</p>
          <div className="mt-2 max-h-48 space-y-1 overflow-y-auto text-sm">
            {aktifUrunler.map((u) => (
              <label key={u.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={!s.sayilanUrunIds?.length || s.sayilanUrunIds.includes(u.id)}
                  onChange={() => sayilanToggle(u.id)}
                />
                {u.ad}
              </label>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5">
        <h2 className="font-semibold text-amber-950">Günün hediyesi</h2>
        <p className="mt-1 text-sm text-amber-900/80">
          Yalnızca bugün (İstanbul) geçerli. Gece yarısı varsayılan hediye ürününe döner.
        </p>
        <div className="mt-3 max-h-52 space-y-1 overflow-y-auto text-sm">
          {aktifUrunler.map((u) => (
            <label key={u.id} className="flex items-center gap-2">
              <input type="checkbox" checked={gununIds.includes(u.id)} onChange={() => gununToggle(u.id)} />
              {u.ad}
            </label>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-card p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">Ek kampanyalar</h2>
          <button
            type="button"
            onClick={kampanyaEkle}
            className="rounded-full border border-line px-3 py-1 text-xs font-semibold"
          >
            + Kampanya
          </button>
        </div>
        {(s.kampanyalar ?? []).length === 0 ? (
          <p className="mt-2 text-sm text-muted">İsteğe bağlı eşzamanlı kampanyalar.</p>
        ) : (
          <ul className="mt-4 space-y-4">
            {(s.kampanyalar ?? []).map((k) => (
              <li key={k.id} className="rounded-xl border border-line p-3">
                <input
                  className="w-full rounded-lg border border-line px-2 py-1 text-sm font-semibold"
                  value={k.ad}
                  onChange={(e) => {
                    const kampanyalar = (s.kampanyalar ?? []).map((x) =>
                      x.id === k.id ? { ...x, ad: e.target.value } : x,
                    );
                    patchSadakat({ kampanyalar });
                  }}
                />
                <label className="mt-2 flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={k.aktif !== false}
                    onChange={(e) => {
                      const kampanyalar = (s.kampanyalar ?? []).map((x) =>
                        x.id === k.id ? { ...x, aktif: e.target.checked } : x,
                      );
                      patchSadakat({ kampanyalar });
                    }}
                  />
                  Aktif
                </label>
                <label className="mt-2 block text-xs">
                  Damga sayısı
                  <input
                    type="number"
                    min={1}
                    className="mt-0.5 w-20 rounded border border-line px-2 py-1"
                    value={k.damgaSayisi}
                    onChange={(e) => {
                      const kampanyalar = (s.kampanyalar ?? []).map((x) =>
                        x.id === k.id
                          ? { ...x, damgaSayisi: Math.max(1, Number(e.target.value) || 10) }
                          : x,
                      );
                      patchSadakat({ kampanyalar });
                    }}
                  />
                </label>
                <UrunSec
                  urunler={aktifUrunler}
                  secili={k.varsayilanHediyeUrunId}
                  etiket="Hediye ürün"
                  onSec={(id) => {
                    const kampanyalar = (s.kampanyalar ?? []).map((x) =>
                      x.id === k.id ? { ...x, varsayilanHediyeUrunId: id } : x,
                    );
                    patchSadakat({ kampanyalar });
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function UrunSec({
  urunler,
  secili,
  etiket,
  onSec,
}: {
  urunler: Urun[];
  secili: string;
  etiket: string;
  onSec: (id: string) => void;
}) {
  return (
    <label className="block text-sm">
      {etiket}
      <select
        className="mt-1 w-full rounded-xl border border-line px-3 py-2"
        value={secili}
        onChange={(e) => onSec(e.target.value)}
      >
        <option value="">Seçin</option>
        {urunler.map((u) => (
          <option key={u.id} value={u.id}>
            {u.ad} · {u.fiyat} TL
          </option>
        ))}
      </select>
    </label>
  );
}
