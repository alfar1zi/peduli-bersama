#!/usr/bin/env bash
# Checks tracked files only. Untracked local .env is ignored by design.
set -euo pipefail

patterns=(
  'DATABASE_URL=[[:space:]]*postgres(ql)?://[^$[:space:]]'
  'SESSION_SECRET=[[:space:]]*[^$[:space:]]'
  'PHONE_ENC_KEY=[[:space:]]*[^$[:space:]]'
  'PHONE_HASH_PEPPER=[[:space:]]*[^$[:space:]]'
  'JOBS_SECRET=[[:space:]]*[^$[:space:]]'
  '-----BEGIN [A-Z ]*PRIVATE KEY-----'
  'AKIA[0-9A-Z]{16}'
  'ghp_[A-Za-z0-9]{36}'
  'sk-[A-Za-z0-9]{20,}'
)

status=0
for pattern in "${patterns[@]}"; do
  if git grep -nE "$pattern" -- . ':(exclude).env.example' ':(exclude)scripts/secret-scan.sh' >/dev/null 2>&1; then
    echo "Potential secret found for pattern: $pattern"
    git grep -nE "$pattern" -- . ':(exclude).env.example' ':(exclude)scripts/secret-scan.sh' || true
    status=1
  fi
done

if [ "$status" -eq 0 ]; then
  echo "secret-scan: clean"
fi
exit "$status"
