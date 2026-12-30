#!/usr/bin/env bash
# Runs once, when the dev container is created.
set -euo pipefail
cd "$(dirname "$0")/.."

command -v pnpm >/dev/null || sudo corepack enable
pnpm install --frozen-lockfile

if [ ! -f .env ]; then
  cp .env.example .env
  sed -i 's#^DATABASE_URL=.*#DATABASE_URL=postgresql://postgres:postgres@localhost:5432/leados_v2#' .env
  # In a Codespace the browser reaches the app through a forwarded https address.
  if [ -n "${CODESPACE_NAME:-}" ]; then
    sed -i "s#^APP_ORIGIN=.*#APP_ORIGIN=https://${CODESPACE_NAME}-5173.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}#" .env
  fi
fi

# Postgres takes TCP connections only once its first start is complete.
for _ in $(seq 1 60); do
  (echo >/dev/tcp/127.0.0.1/5432) 2>/dev/null && break
  sleep 1
done

pnpm --filter @leados/shared build
pnpm db:migrate

cat <<'EOF'

Ready. Next:
  pnpm db:seed -- --demo   # an admin account plus demo data; it prints the login
  pnpm dev                 # web app on port 5173, API on port 4000
  pnpm test                # the whole suite, against the dev container's Postgres
EOF
