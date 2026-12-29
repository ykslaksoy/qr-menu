import { NextResponse } from "next/server";
import { isletmePersonelKontrol } from "@/lib/auth-server";
import { personelGorunenAd } from "@/lib/personel";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ slug: string }> };

/** İşletmedeki GARSON üyeleri (sorumlu masa ataması için). */
export async function GET(_req: Request, { params }: Params) {
  const { slug } = await params;
  const yetki = await isletmePersonelKontrol(slug, ["yonetici", "garson"]);
  if (!yetki) {
    return NextResponse.json({ hata: "Yetkisiz" }, { status: 401 });
  }

  const uyeler = await prisma.isletmeUye.findMany({
    where: { isletmeId: yetki.efektif.kayit.id, rol: "GARSON", aktif: true },
    include: { user: { select: { id: true, email: true, ad: true } } },
    orderBy: [{ ad: "asc" }, { user: { email: "asc" } }],
  });

  const garsonlar = uyeler.map((u) => ({
    uyeId: u.id,
    userId: u.userId,
    email: u.user.email,
    ad: personelGorunenAd(u.ad, u.user.email, u.user.ad),
  }));

  return NextResponse.json({
    ben: yetki.user.id,
    garsonlar,
  });
}