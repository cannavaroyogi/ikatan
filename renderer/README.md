# ikatan renderer

Films a Motion Story invitation's opening into a vertical MP4 (720×1280, ~18 s, with the invitation's music) for
WhatsApp/Instagram Stories. Only the worker calls it, one video at a time (`POST /render {"url": …}` → `video/mp4`). It also
transcodes customer videos for "Desain Sendiri · Video" (`POST /transcode` → 720p MP4, `POST /poster` → JPEG);
it only accepts URLs of the form `$ALLOWED_ORIGIN/render/reel/<uuid>?t=…`. See `backend/internal/reel` for the queue
and cleanup, and `web/components/invitation/story/ReelFilm.tsx` for the page it films.

- Build & push: `./build-image.sh` → `RENDER_TAG=…`, then `cd ../deploy/k8s && TAG=… RENDER_TAG=… ./deploy.sh`.
- Env: `ALLOWED_ORIGIN` (web app origin), `PORT` (8090), `FPS` (30), `SCALE` (2 → 720×1280), `JOB_TIMEOUT_MS`.
- Local: `ALLOWED_ORIGIN=http://127.0.0.1:3000 node server.cjs` with `CHROME_PATH`/`FFMPEG_PATH` if not in the image.
