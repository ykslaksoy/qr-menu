import { NextResponse } from "next/server";
import { personelYonetimKontrol, sifreHash } from "@/lib/auth-server";
import { personelListeSatirHazirla, PERSONEL_ROL_SECENEKLERI } from "@/lib/personel";
import { prisma } from "@/lib/prisma";

function rolGecerli(rol: string): rol is (typeof PERSONEL_ROL_SECENEKLERI)[number] {
  return PERSONEL_ROL_SECENEKLERI.includes(rol as (typeof PERSONEL_ROL_SECENEKLERI)[number]);
}

export async function GET() {
  const yetki = await personelYonetimKontrol();
  if (!yetki) {
    return NextResponse.json({ hata: "Personel yönetimi için şube yöneticisi oturumu gerekli" }, { status: 403 });
  }

  const uyeler = await prisma.isletmeUye.findMany({
    where: { isletmeId: yetki.efektif.kayit.id },
    include: { user: { select: { id: true, email: true } } },
    orderBy: [{ aktif: "desc" }, { ad: "asc" }, { user: { email: "asc" } }],
  });

  const sahip = await prisma.user.findUnique({
    where: { id: yetki.efektif.kayit.userId },
    select: { id: true, email: true },
  });

  return NextResponse.json({
    personeller: uyeler.map((u) => personelListeSatirHazirla(yetki.efektif.isletme, u)),
    sahip: sahip ? { userId: sahip.id, email: sahip.email } : null,
  });
}

export async function POST(req: Request) {
  const yetki = await personelYonetimKontrol();
  if (!yetki) {
    return NextResponse.json({ hata: "Personel yönetimi için şube yöneticisi oturumu gerekli" }, { status: 403 });
  }

  const body = (await req.json()) as {
    ad?: string;
    rol?: string;
    email?: string;
    sifre?: string;
  };

  const ad = body.ad?.trim() ?? "";
  const email = body.email?.trim().toLowerCase() ?? "";
  const sifre = body.sifre ?? "";
  const rol = body.rol ?? "";

  if (!ad || !email || !sifre || !rolGecerli(rol)) {
    return NextResponse.json({ hata: "Ad, e-posta, şifre ve rol gerekli" }, { status: 400 });
  }
  if (sifre.length < 6) {
    return NextResponse.json({ hata: "Şifre en az 6 karakter olmalı" }, { status: 400 });
  }

  const emailVar = await prisma.user.findUnique({ where: { email } });
  if (emailVar) {
    return NextResponse.json({ hata: "Bu e-posta başka bir hesapta kayıtlı" }, { status: 409 });
  }

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: await sifreHash(sifre),
      uyelikler: {
        create: {
          isletmeId: yetki.efektif.kayit.id,
          rol,
          ad,
          aktif: true,
        },
      },
    },
  });

  const uye = await prisma.isletmeUye.findFirstOrThrow({
    where: { userId: user.id, isletmeId: yetki.efektif.kayit.id },
    include: { user: { select: { id: true, email: true } } },
  });

  return NextResponse.json({
    ok: true,
    personel: personelListeSatirHazirla(yetki.efektif.isletme, uye),
  });
}