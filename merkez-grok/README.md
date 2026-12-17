# Merkez — Grok sohbet aynası (GitHub)

Grok mobildeki ajan sohbetleri burada **tam metin** tutulur. Cursor **Merkez** ajanı `log.jsonl` dosyasını okuyup sohbeti kullanıcıya aktarır.

## Canlı günlük

- Tüm ajanlar: [`log.jsonl`](./log.jsonl)
- **Etsy Lamba akışı:** [`etsy-lamba.jsonl`](./etsy-lamba.jsonl) — ayrıntı [ETSY-AKIS.md](./ETSY-AKIS.md)
- Dal: **`merkez-sohbet`** (`main` kirlenmez)

Web editörler:  
https://github.com/ykslaksoy/qr-menu/edit/merkez-sohbet/merkez-grok/log.jsonl  
https://github.com/ykslaksoy/qr-menu/edit/merkez-sohbet/merkez-grok/etsy-lamba.jsonl

## Satır formatı

```json
{"t":"2026-12-17T21:00+03:00","ajan":"Etsy Lamba","kim":"kullanici","mesaj":"Tam mesaj metni"}
{"t":"2026-12-17T21:01+03:00","ajan":"Etsy Lamba","kim":"grok","mesaj":"Tam yanıt metni"}
```

- **ajan:** SuperKuzu, DragonComp, Etsy Lamba, Yatırım Danışmanı, …
- **kim:** `kullanici` veya `grok`
- **mesaj:** kısaltma yok

## Cursor Merkez

https://cursor.com/agents/bc-01a28511-3202-7132-8140-85eb1b2dba13

Talimatlar: [TALIMAT-GROK.md](./TALIMAT-GROK.md)