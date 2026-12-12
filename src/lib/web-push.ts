import * as webpush from "web-push";
import type { PushAbone } from "@/lib/anlik-kampanya";

function vapidKeys() {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject =
    process.env.VAPID_SUBJECT?.trim() || "mailto:destek@sofra.app";
  return { publicKey, privateKey, subject };
}

export function vapidYapilandirildi(): boolean {
  const { publicKey, privateKey } = vapidKeys();
  return Boolean(publicKey && privateKey);
}

export function vapidPublicKey(): string | null {
  return vapidKeys().publicKey ?? null;
}

let vapidAyarlandi = false;

function vapidHazirla() {
  if (vapidAyarlandi || !vapidYapilandirildi()) return;
  const { publicKey, privateKey, subject } = vapidKeys();
  webpush.setVapidDetails(subject, publicKey!, privateKey!);
  vapidAyarlandi = true;
}

export type KampanyaPushIcerik = {
  title: string;
  body: string;
  slug: string;
  kampanyaId: string;
};

export async function kampanyaPushGonder(
  aboneler: PushAbone[],
  icerik: KampanyaPushIcerik,
): Promise<{ gonderilen: number; hatalar: number }> {
  if (!vapidYapilandirildi()) return { gonderilen: 0, hatalar: 0 };
  vapidHazirla();
  const payload = JSON.stringify({
    title: icerik.title,
    body: icerik.body,
    url: `/m/${icerik.slug}?kampanya=${encodeURIComponent(icerik.kampanyaId)}`,
    kampanyaId: icerik.kampanyaId,
  });
  let gonderilen = 0;
  let hatalar = 0;
  await Promise.all(
    aboneler.map(async (a) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: a.endpoint,
            keys: a.keys,
          },
          payload,
        );
        gonderilen += 1;
      } catch {
        hatalar += 1;
      }
    }),
  );
  return { gonderilen, hatalar };
}