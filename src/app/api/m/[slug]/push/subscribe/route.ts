import { NextResponse } from "next/server";
import type { PushAbone } from "@/lib/anlik-kampanya";
import { isletmeAtomikGuncelle, isletmeSlugIleGetir } from "@/lib/auth-server";
import { vapidPublicKey, vapidYapilandirildi } from "@/lib/web-push";

type Params = { params: Promise<{ slug: string }> };

export async function GET(_req: Request, { params }: Params) {
  const { slug } = await params;
  const mevcut = await isletmeSlugIleGetir(slug);
  if (!mevcut) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });
  return NextResponse.json({
    yapilandirildi: vapidYapilandirildi(),
    publicKey: vapidPublicKey(),
  });
}

export async function POST(req: Request, { params }: Params) {
  const { slug } = await params;
  const mevcut = await isletmeSlugIleGetir(slug);
  if (!mevcut) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });

  if (!vapidYapilandirildi()) {
    return NextResponse.json({ hata: "Push yapılandırılmamış", kod: "VAPID_YOK" }, { status: 503 });
  }

  const body = (await req.json()) as {
    subscription?: { endpoint: string; keys: { p256dh: string; auth: string } };
    kvkkTicariOnay?: boolean;
  };

  if (!body.subscription?.endpoint || !body.kvkkTicariOnay) {
    return NextResponse.json({ hata: "Onay ve abonelik gerekli" }, { status: 400 });
  }

  const abone: PushAbone = {
    endpoint: body.subscription.endpoint,
    keys: body.subscription.keys,
    onayTs: Date.now(),
    kvkkTicariOnay: true,
  };

  const kayit = await isletmeAtomikGuncelle(slug, (i) => {
    const liste = (i.pushAboneler ?? []).filter((a) => a.endpoint !== abone.endpoint);
    return { ...i, pushAboneler: [...liste, abone] };
  });
  if (!kayit) return NextResponse.json({ hata: "Kaydedilemedi" }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request, { params }: Params) {
  const { slug } = await params;
  const body = (await req.json().catch(() => ({}))) as { endpoint?: string };
  if (!body.endpoint) return NextResponse.json({ hata: "endpoint gerekli" }, { status: 400 });

  const kayit = await isletmeAtomikGuncelle(slug, (i) => ({
    ...i,
    pushAboneler: (i.pushAboneler ?? []).filter((a) => a.endpoint !== body.endpoint),
  }));
  if (!kayit) return NextResponse.json({ hata: "İşletme bulunamadı" }, { status: 404 });
  return NextResponse.json({ ok: true });
}