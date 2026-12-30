# Sofra QR Menü (`qr-menu`)

Next.js işletme menüsü, garson/mutfak ekranları ve panel.

## Hızlı başlangıç (Postgres)

Kalıcı veri **PostgreSQL** üzerindedir (Neon uyumlu). Yerel için Docker:

```bash
npm install
docker compose up -d postgres
```

`.env` dosyasında (bkz. `.env.example`):

```env
DATABASE_URL="postgresql://sofra:sofra@localhost:5432/sofra?schema=public"
DIRECT_URL="postgresql://sofra:sofra@localhost:5432/sofra?schema=public"
SOFRA_SESSION_SECRET="gelistirme-icin-uzun-rastgele"
```

```bash
npm run db:migrate:dev
npm run db:seed:all
npm run dev
```

Demo giriş: `demo@sofra.app` / `demo1234` · Garsonlar **Ahmet** / **Mehmet** (`garson@` / `garson2@demo.sofra.app`, şifre `demo1234`).

Ayrıntılar: [docs/postgres-ortam.md](docs/postgres-ortam.md)