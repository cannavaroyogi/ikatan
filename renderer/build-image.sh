#!/usr/bin/env bash
# Build the renderer image (Playwright base with Chromium + our server and a static ffmpeg) and push it to
# localhost:5000 with crane (no Docker needed). Prints the tag; deploy with RENDER_TAG=<tag> ../deploy/k8s/deploy.sh.
# The base is ~1 GB compressed; crane copies it into the local registry once, later builds reuse the layers.
set -euo pipefail
BASE=mcr.microsoft.com/playwright:v1.66.0-noble   # keep in step with playwright-core in package.json
CRANE=${CRANE:-crane}; command -v "$CRANE" >/dev/null || CRANE=~/go/bin/crane
TAG=${TAG:-$(date +%Y%m%d%H%M%S)}
W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
mkdir -p "$W/app"
cp "$(dirname "$0")/package.json" "$(dirname "$0")/server.cjs" "$W/app/"
(cd "$W/app" && npm install --omit=dev --no-audit --no-fund --loglevel=error)
chmod -R a+rX "$W/app"
chmod a+rx "$W/app/node_modules/@ffmpeg-installer/linux-x64/ffmpeg"   # npm may skip its postinstall chmod
tar -C "$W" --owner=0 --group=0 -cf "$W/app.tar" app
"$CRANE" append --insecure --platform linux/amd64 -b "$BASE" -f "$W/app.tar" -t "localhost:5000/ikatan-renderer:$TAG-base"
"$CRANE" mutate --insecure "localhost:5000/ikatan-renderer:$TAG-base" --entrypoint=node,/app/server.cjs --workdir=/app \
  --user=1001:1001 --env HOME=/tmp --env NODE_ENV=production -t "localhost:5000/ikatan-renderer:$TAG"
echo "RENDER_TAG=$TAG"
