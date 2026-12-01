// One-time (and repeatable) setup of a hosted Supabase project:
//   1. apply supabase/migrations with the Supabase CLI (`db push`)
//   2. create/refresh demo accounts + sample document (scripts/seed.ts)
// Reads secrets from .env.hosted.local (git-ignored). Usage: npm run hosted:setup
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

// 1. Load and check env.
try {
  process.loadEnvFile(".env.hosted.local");
} catch {
  console.error("Missing .env.hosted.local (copy .env.example and fill in the hosted values).");
  process.exit(1);
}
const required = ["SUPABASE_DB_URL", "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"];
const missing = required.filter((name) => !process.env[name]);
if (missing.length) {
  console.error(`Set ${missing.join(", ")} in .env.hosted.local`);
  process.exit(1);
}

const run = (cmd, args) => {
  const result = spawnSync(cmd, args, { stdio: "inherit", env: process.env });
  if (result.status !== 0) process.exit(result.status ?? 1);
};

// 2. Apply migrations (no shell: the DB URL is passed as a single argument).
const cli = join("node_modules", "supabase", "dist", "supabase.js");
if (!existsSync(cli)) {
  console.error("Supabase CLI not found; run npm install.");
  process.exit(1);
}
console.log("Applying migrations…");
run(process.execPath, [cli, "db", "push", `--remote=${process.env.SUPABASE_DB_URL}`, "--yes"]);

// 3. Seed demo accounts and the sample document.
console.log("Seeding demo data…");
run(process.execPath, ["--import", "tsx", join("scripts", "seed.ts")]);
console.log("Hosted Supabase is ready.");
