#!/usr/bin/env bash
# Pre-deployment checks. Run before pushing to Vercel. Read-only, no deploy.
set -euo pipefail

cd "$(dirname "$0")/.."

echo "== secret scan =="
bash scripts/secret-scan.sh

echo "== lint =="
pnpm lint

echo "== typecheck =="
pnpm typecheck

echo "== tests =="
pnpm test

echo "== build =="
pnpm build

echo "== deployment files =="
test -f vercel.json && echo "vercel.json: present"
for key in DATABASE_URL AUTH_SECRET PHONE_ENC_KEY PHONE_HASH_PEPPER JOBS_SECRET CRON_SECRET OTP_PROVIDER DEMO_MODE APP_BASE_URL DEFAULT_LOCALE; do
  printf '%s: ' "$key"
  if [ -n "${!key:-}" ]; then echo "set in shell env"; else echo "NOT set (set it in Vercel Dashboard)"; fi
done

echo "pre-deploy checks passed"
