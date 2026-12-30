import { NextResponse } from "next/server";
import { isletmeSlugIleGetir } from "@/lib/auth-server";
import { menuPlanBilgi } from "@/lib/plan-kilit";
import { varsayilanParaBirimiAyarlari } from "@/lib/para-birimi";
import { isletmeKonumTanimli } from "@/lib/masa-konum";
import { masaGuvenlikAl, musteriAdisyonEtiketi, musteriCagriButonlariAl } from "@/lib/masa-oturum";
import { kvkkBirlestir } from "@/lib/kvkk-sablonlari";
import {
  aktifAnlikKampanya,
  anlikKampanyaBakim,
  musteriKampanyaPayload,
} from "@/lib/anlik-kampanya";
import { gununHediyeleriAktif, sadakatAl, sadakatGunBakim } from "@/lib/sadakat";
import { vapidPublicKey, vapidYapilandirildi } from "@/lib/web-push";

type Params = { params: Promise<{ slug: string }> };

export async function GET(_req: Request, { params }: Params) {
  const { slug } = await params;
  const sonuc = await isletmeSlugIleGetir(slug);
  if (!sonuc) {
    return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });
  }
  let { isletme } = sonuc;
  isletme = sadakatGunBakim(anlikKampanyaBakim(isletme));
  const plan = menuPlanBilgi(isletme);
  const sadakat = sadakatAl(isletme);
  const masaGuvenlik = masaGuvenlikAl(isletme);
  return NextResponse.json({
    slug: isletme.slug,
    kafeAdi: isletme.kafeAdi,
    logoUrl: isletme.logoUrl ?? null,
    kapakUrl: isletme.kapakUrl ?? null,
    kategoriler: isletme.kategoriler,
    urunler: isletme.urunler.filter((u) => u.aktif),
    masalar: isletme.masalar,
    tema: isletme.tema,
    planId: plan.planId,
    odemePlanId: plan.odemePlanId,
    filigran: plan.filigran,
    siparisAcik: plan.siparisAcik,
    masaGuvenlikAktif: masaGuvenlik.aktif,
    masaGuvenlikModu: masaGuvenlik.aktif ? (masaGuvenlik.guvenlikModu ?? "garson_onay") : undefined,
    masaGuvenlikKonumKontrol:
      masaGuvenlik.aktif &&
      masaGuvenlik.guvenlikModu === "garson_onay_konum" &&
      isletmeKonumTanimli(masaGuvenlik.konum),
    adisyonMusteriEtiket: musteriAdisyonEtiketi(masaGuvenlik),
    musteriCagriButonlari: musteriCagriButonlariAl(masaGuvenlik),
    adetAlti: plan.adetAlti,
    paraBirimi: isletme.paraBirimi ?? varsayilanParaBirimiAyarlari(),
    kvkk: (() => {
      const k = kvkkBirlestir(isletme.kvkk);
      return k.yayinda
        ? { aydinlatmaMetni: k.aydinlatmaMetni, cerezMetni: k.cerezMetni }
        : null;
    })(),
    sadakat: sadakat
      ? {
          aktif: sadakat.aktif,
          damgaSayisi: sadakat.damgaSayisi,
          gununHediyeUrunIds: gununHediyeleriAktif(isletme),
        }
      : null,
    anlikKampanya: (() => {
      const k = aktifAnlikKampanya(isletme);
      return k ? musteriKampanyaPayload(k, isletme) : null;
    })(),
    push: {
      yapilandirildi: vapidYapilandirildi(),
      publicKey: vapidPublicKey(),
    },
  });
}
