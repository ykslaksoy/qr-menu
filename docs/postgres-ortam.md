# Postgres (Neon) — kalıcı veritabanı

Üretim ve geliştirme varsayılanı **PostgreSQL** (`prisma/schema.prisma`). SQLite `prisma/seed.db` artık kullanılmaz (eski serverless bootstrap).

## Ortam değişkenleri

| Değişken | Zorunlu | Açıklama |
|----------|---------|----------|
| `DATABASE_URL` | Evet | Uygulama bağlantısı. Neon’da genelde **pooled** URL (`?sslmode=require`) |
| `DIRECT_URL` | Neon pooled kullanıyorsanız | `prisma migrate deploy` için **doğrudan** bağlantı. Yerelde pool yoksa `DATABASE_URL` ile aynı olabilir |

Örnek: [.env.example](../.env.example)

## Yerel geliştirme

```bash
docker compose up -d postgres
cp .env.example .env   # DATABASE_URL ve DIRECT_URL'yi localhost olarak düzenleyin

npm run db:migrate:dev   # ilk kurulum / şema değişikliği
npm run db:seed:postgres # migrate + demo seed (Cafe Ada + Neşe)
npm run dev
```

Tek seferlik seed (migrate zaten uygulandıysa):

```bash
npm run db:seed:all
```

## Deploy (Vercel)

1. Neon projesi oluşturun; pooled + direct connection string’leri alın.
2. Vercel → Settings → Environment Variables: `DATABASE_URL`, `DIRECT_URL`, `SOFRA_SESSION_SECRET`.
3. `npm run build` sırasında `DATABASE_URL` Postgres ise `prisma migrate deploy` çalışır.
4. İlk kurulumda bir kez seed: `DATABASE_URL=... DIRECT_URL=... npm run db:seed:all` (lokal veya CI job).

Build, Postgres URL olmadan da geçer (migrate atlanır); production’da mutlaka env tanımlayın.