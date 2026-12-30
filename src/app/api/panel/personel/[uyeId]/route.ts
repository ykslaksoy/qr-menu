import { NextResponse } from "next/server";
import { isletmeKaydet, personelYonetimKontrol, sifreHash } from "@/lib/auth-server";
import {
  personelListeSatirHazirla,
  personelSorumluluklariTemizle,
  PERSONEL_ROL_SECENEKLERI,
} from "@/lib/personel";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ uyeId: string }> };

function rolGecerli(rol: string): rol is (typeof PERSONEL_ROL_SECENEKLERI)[number] {
  return PERSONEL_ROL_SECENEKLERI.includes(rol as (typeof PERSONEL_ROL_SECENEKLERI)[number]);
}

export async function PATCH(req: Request, { params }: Params) {
  const yetki = await personelYonetimKontrol();
  if (!yetki) {
    return NextResponse.json({ hata: "Personel yönetimi için şube yöneticisi oturumu gerekli" }, { status: 403 });
  }

  const { uyeId } = await params;
  const mevcut = await prisma.isletmeUye.findFirst({
    where: { id: uyeId, isletmeId: yetki.efektif.kayit.id },
    include: { user: { select: { id: true, email: true } } },
  });
  if (!mevcut) {
    return NextResponse.json({ hata: "Personel bulunamadı" }, { status: 404 });
  }

  const body = (await req.json()) as {
    ad?: string;
    rol?: string;
    aktif?: boolean;
    sifre?: string;
  };

  const data: { ad?: string; rol?: (typeof PERSONEL_ROL_SECENEKLERI)[number]; aktif?: boolean } = {};
  if (body.ad !== undefined) data.ad = body.ad.trim();
  if (body.rol !== undefined) {
    if (!rolGecerli(body.rol)) {
      return NextResponse.json({ hata: "Geçersiz rol" }, { status: 400 });
    }
    data.rol = body.rol;
  }
  if (body.aktif !== undefined) data.aktif = Boolean(body.aktif);

  if (body.sifre !== undefined) {
    if (body.sifre.length < 6) {
      return NextResponse.json({ hata: "Şifre en az 6 karakter olmalı" }, { status: 400 });
    }
    await prisma.user.update({
      where: { id: mevcut.userId },
      data: { passwordHash: await sifreHash(body.sifre) },
    });
  }

  const guncelUye = await prisma.isletmeUye.update({
    where: { id: mevcut.id },
    data,
    include: { user: { select: { id: true, email: true } } },
  });

  let isletme = yetki.efektif.isletme;
  if (data.aktif === false && mevcut.rol === "GARSON") {
    const temiz = personelSorumluluklariTemizle(isletme, mevcut.userId);
    if (temiz !== isletme) {
      isletme = temiz;
      await isletmeKaydet(yetki.efektif.kayit.id, isletme);
    }
  }

  return NextResponse.json({
    ok: true,
    personel: personelListeSatirHazirla(isletme, guncelUye),
    yeniSifre: body.sifre ? body.sifre : undefined,
  });
}