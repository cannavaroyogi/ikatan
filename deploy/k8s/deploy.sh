#!/usr/bin/env bash
# Deploy ikatan.live to K3s (namespace "ikatan").
# Usage: TAG=<image tag in localhost:5055> [RENDER_TAG=<renderer tag>] [ADMIN_EMAILS=you@example.com] ./deploy.sh
# RENDER_TAG defaults to the renderer image already running (build one with ../../renderer/build-image.sh).
set -euo pipefail
cd "$(dirname "$0")"
: "${TAG:?set TAG to the image tag pushed to localhost:5055}"
HOST=ikatan.live
OLD_HOST=ikatan.goylearncloud.xyz   # redirects to $HOST
kubectl apply -f 00-namespace.yaml

# TLS for the origin (Cloudflare "Full" mode accepts a self-signed origin certificate).
# Replace with a Cloudflare Origin CA cert for "Full (strict)": kubectl -n ikatan create secret tls ikatan-live-tls --cert=.. --key=..
mk_tls() { # <secret> <host>
  kubectl -n ikatan get secret "$1" >/dev/null 2>&1 && return 0
  local tmp; tmp=$(mktemp -d)
  openssl req -x509 -newkey rsa:2048 -nodes -days 825 -subj "/CN=$2" -addext "subjectAltName=DNS:$2" \
    -keyout "$tmp/tls.key" -out "$tmp/tls.crt" 2>/dev/null
  kubectl -n ikatan create secret tls "$1" --cert="$tmp/tls.crt" --key="$tmp/tls.key"
  rm -rf "$tmp"
}
mk_tls ikatan-live-tls "$HOST"
mk_tls ikatan-tls "$OLD_HOST"

# App secrets are generated once in-cluster and never written to disk.
if ! kubectl -n ikatan get secret ikatan-secrets >/dev/null 2>&1; then
  PGPASS=$(openssl rand -hex 24)
  kubectl -n ikatan create secret generic ikatan-secrets \
    --from-literal=POSTGRES_PASSWORD="$PGPASS" \
    --from-literal=DATABASE_URL="postgres://ikatan:${PGPASS}@ikatan-postgres:5432/ikatan?sslmode=disable" \
    --from-literal=GUEST_TOKEN_SECRET="$(openssl rand -base64 48)" \
    --from-literal=ADMIN_EMAILS="${ADMIN_EMAILS:-}"
elif [ -n "${ADMIN_EMAILS:-}" ]; then
  kubectl -n ikatan patch secret ikatan-secrets -p "{\"stringData\":{\"ADMIN_EMAILS\":\"${ADMIN_EMAILS}\"}}"
fi

kubectl apply -f 05-registry.yaml -f 10-data.yaml -f 30-networkpolicy.yaml   # 05: our own registry (localhost:5055)
kubectl -n ikatan rollout status statefulset/ikatan-postgres --timeout=180s
sed "s/__TAG__/${TAG}/g" 20-app.yaml | kubectl apply -f -
RENDER_TAG=${RENDER_TAG:-$(kubectl -n ikatan get deploy ikatan-render -o jsonpath='{.spec.template.spec.containers[0].image}' 2>/dev/null | sed 's/.*://')}
if [ -n "$RENDER_TAG" ]; then
  sed "s/__RENDER_TAG__/${RENDER_TAG}/g" 25-render.yaml | kubectl apply -f -
  kubectl -n ikatan rollout status deploy/ikatan-render --timeout=300s
else
  echo "renderer not deployed (no RENDER_TAG): story videos will fail until it is"
fi
for d in ikatan-redis ikatan-api ikatan-worker ikatan-web; do kubectl -n ikatan rollout status deploy/$d --timeout=240s; done
kubectl -n ikatan get pods -o wide
