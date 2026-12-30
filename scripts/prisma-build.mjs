import { execSync } from "node:child_process";

const url = process.env.DATABASE_URL ?? "";
const postgres =
  url.startsWith("postgresql://") || url.startsWith("postgres://");

if (postgres) {
  const direct = process.env.DIRECT_URL ?? url;
  if (!process.env.DIRECT_URL && direct) {
    process.env.DIRECT_URL = direct;
  }
  execSync("npx prisma migrate deploy", { stdio: "inherit" });
} else {
  console.log(
    "[prisma-build] DATABASE_URL Postgres değil — migrate deploy atlandı (CI önizleme / yerel .env yok).",
  );
}