-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "IsletmeRol" AS ENUM ('YONETICI', 'GARSON', 'MUTFAK');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "ad" TEXT,
    "platformAdmin" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Zincir" (
    "id" TEXT NOT NULL,
    "ad" TEXT NOT NULL,
    "menuSlug" TEXT,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Zincir_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Isletme" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "kafeAdi" TEXT NOT NULL,
    "veri" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "zincirId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Isletme_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IsletmeUye" (
    "id" TEXT NOT NULL,
    "isletmeId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "rol" "IsletmeRol" NOT NULL,

    CONSTRAINT "IsletmeUye_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Session_token_key" ON "Session"("token");

-- CreateIndex
CREATE UNIQUE INDEX "Zincir_menuSlug_key" ON "Zincir"("menuSlug");

-- CreateIndex
CREATE UNIQUE INDEX "Zincir_userId_key" ON "Zincir"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Isletme_slug_key" ON "Isletme"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "IsletmeUye_isletmeId_userId_key" ON "IsletmeUye"("isletmeId", "userId");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Zincir" ADD CONSTRAINT "Zincir_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Isletme" ADD CONSTRAINT "Isletme_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Isletme" ADD CONSTRAINT "Isletme_zincirId_fkey" FOREIGN KEY ("zincirId") REFERENCES "Zincir"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IsletmeUye" ADD CONSTRAINT "IsletmeUye_isletmeId_fkey" FOREIGN KEY ("isletmeId") REFERENCES "Isletme"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IsletmeUye" ADD CONSTRAINT "IsletmeUye_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;