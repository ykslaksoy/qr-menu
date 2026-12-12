import { canliAbone, type CanliOlay } from "@/lib/canli-bus";
import { isletmeSlugIleGetir } from "@/lib/auth-server";

type Params = { params: Promise<{ slug: string }> };

const MUSTERI_OLAYLARI = new Set<CanliOlay["tur"]>([
  "kampanya_basla",
  "kampanya_bitir",
  "menu_guncelle",
  "ping",
]);

/** Müşteri menüsü — kampanya ve menü olayları (oturum / push için). */
export async function GET(req: Request, { params }: Params) {
  const { slug } = await params;
  const mevcut = await isletmeSlugIleGetir(slug);
  if (!mevcut) {
    return new Response(JSON.stringify({ hata: "İşletme bulunamadı" }), { status: 404 });
  }

  const encoder = new TextEncoder();
  let kapat: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const gonder = (olay: CanliOlay) => {
        if (!MUSTERI_OLAYLARI.has(olay.tur)) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(olay)}\n\n`));
        } catch {
          /* */
        }
      };
      gonder({ tur: "ping", ts: Date.now() });
      kapat = canliAbone(slug, gonder);
      heartbeat = setInterval(() => gonder({ tur: "ping", ts: Date.now() }), 25_000);
      req.signal.addEventListener("abort", () => {
        if (heartbeat) clearInterval(heartbeat);
        kapat?.();
        try {
          controller.close();
        } catch {
          /* */
        }
      });
    },
    cancel() {
      if (heartbeat) clearInterval(heartbeat);
      kapat?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}