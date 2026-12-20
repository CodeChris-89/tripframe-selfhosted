<p align="center">
  <img src="public/brand/tripframe-horizontal-color.svg" alt="Tripframe Self-Hosted" width="320">
</p>

<p align="center">
  <strong>TripFrame Self-Hosted (Unraid / Docker)</strong><br>
  A self-hosted fork of <a href="https://github.com/JJanyar/tripframe">JJanyar/tripframe</a> with automatic folder ingestion, HTTP Range streaming, live updates, and cached server-side thumbnails.
</p>

<p align="center">
  <a href="https://github.com/JJanyar/tripframe"><img alt="Upstream" src="https://img.shields.io/badge/upstream-JJanyar%2Ftripframe-17191E?style=flat-square"></a>
  <a href="https://github.com/CodeChris-89/tripframe-selfhosted/pkgs/container/tripframe-selfhosted"><img alt="GHCR" src="https://img.shields.io/badge/image-ghcr.io-FFC21A?style=flat-square&labelColor=17191E"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-8C919A?style=flat-square"></a>
</p>

## Credits & Upstream

This repository is a fork of **[TripFrame](https://github.com/JJanyar/tripframe)** by **[JJanyar](https://github.com/JJanyar)**, licensed under the [MIT License](LICENSE). All core dashcam parsing, front/rear synced playback, GPS map/telemetry views, frame export, clip joining, and UI translations come from the upstream project.

## What This Fork Adds

Upstream TripFrame is a purely client-side static site that opens a local SD card via the browser File System Access API. This self-hosted edition adds a lightweight Node.js backend (`server/`) and minimal frontend integration (`src/server.js`) so you can run it on **Unraid** (or any Docker host):

- **Auto-ingests `/footage` (read-only safe):** Recursively discovers dashcam videos & photos (`mp4`, `mov`, `ts`, `avi`, `mkv`, `jpg`, `jpeg`, `png`), preserving folder layout (`Movie/RO/`, `Event/`, `Parking/`, etc.) so camera pairing and event/parking tags work identically.
- **Unraid FUSE-safe live watching:** Combines `fs.watch` with periodic polling (`SCAN_INTERVAL_SEC=30`), so files arriving via SMB, Syncthing, rclone, or Wi-Fi dashcam sync scripts on `/mnt/user/...` shares are always picked up.
- **Write-stability guard (`SETTLE_SECONDS=3`):** Waits for actively written files to stop changing before ingesting them, avoiding half-written metadata or thumbnails.
- **Instant trip grouping:** Reads MP4 `mvhd` durations server-side and caches them in `/data/index.json` so large libraries load immediately.
- **HTTP Range streaming:** Serves video playback, GPS/telemetry parsing, loud-moment audio analysis, and trip merging over HTTP `206 Partial Content` Range requests.
- **Cached server-side thumbnails (`ffmpeg`):** Generates and caches 480px JPEG thumbnails in `/data/thumbs/` (supports H.265/HEVC clips in every browser).
- **Live browser updates (SSE):** Open browser tabs automatically refresh via `/api/events` when new footage arrives (deferred if you're currently watching a clip). A manual **Rescan folder** button is also in the sidebar, and the local folder picker remains available.
- **First-run password protection:** On first visit, you set a password (no username required) stored as a salted `scrypt` hash in `/data/auth.json`. All library, media, thumbnail, rescan, and SSE endpoints require an authenticated `HttpOnly` session cookie. Delete `/data/auth.json` and restart to reset.
- **Direct app landing:** Visiting `http://<unraid-ip>:8080/` redirects straight to `/app/` without the marketing homepage.

---

## Container Package (GHCR)

A GitHub Actions workflow ([`.github/workflows/docker.yml`](.github/workflows/docker.yml)) automatically builds and publishes multi-arch (`linux/amd64`, `linux/arm64`) images to GitHub Container Registry on every push to `main` or `v*` tag:

```text
ghcr.io/codechris-89/tripframe-selfhosted:latest
```

> **Note:** After the first workflow run completes, make sure the package visibility in **GitHub → Packages → `tripframe-selfhosted` → Package settings** is set to **Public** so Unraid can pull it without authentication.

---

## Deploying on Unraid

### Option 1: Native Unraid Docker Template (Recommended)

1. Download the template directly onto your Unraid server via SSH:
   ```bash
   curl -fsSL https://raw.githubusercontent.com/CodeChris-89/tripframe-selfhosted/main/unraid/my-tripframe.xml \
     -o /boot/config/plugins/dockerMan/templates-user/my-tripframe.xml
   ```
2. In the Unraid WebGUI, go to **Docker → Add Container → Select a template → `tripframe`**.
3. Set **Dashcam Footage Folder** (e.g. `/mnt/user/dashcam` → `/footage`, Read Only) and **Timezone**, then click **Apply**.
4. Open `http://<your-unraid-ip>:8080/`.

### Option 2: Docker Compose Manager

1. Copy [`docker-compose.yml`](docker-compose.yml) into Unraid's Docker Compose Manager (or save it on your server).
2. Update the `/footage` volume path (default `/mnt/user/dashcam:/footage:ro`) and `TZ`.
3. Start the stack:
   ```bash
   docker compose up -d
   ```
   *(To build locally instead of pulling from GHCR, uncomment `build: .` and run `docker compose up -d --build`.)*

---

## Configuration (Environment Variables)

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `8080` | Container HTTP port |
| `FOOTAGE_DIR` | `/footage` | Mounted dashcam footage directory to auto-ingest |
| `DATA_DIR` | `/data` | Persistent cache directory (`index.json` and `thumbs/`) |
| `LIBRARY_NAME` | `Dashcam Footage` | Library title displayed in the UI |
| `SCAN_INTERVAL_SEC` | `30` | Periodic rescan interval in seconds (`0` disables polling) |
| `WATCH_ENABLED` | `true` | Enable `fs.watch` alongside periodic polling |
| `SETTLE_SECONDS` | `3` | Wait time after last modification before ingesting a file |
| `SERVER_THUMBS` | `true` | Generate & cache 480px JPEG thumbnails on the server via `ffmpeg` |
| `AUTH_ENABLED` | `true` | Require password login (first visitor sets password; stored hashed in `/data/auth.json`) |
| `THUMB_CONCURRENCY` | `2` | Max simultaneous `ffmpeg` thumbnail workers |
| `FOLLOW_SYMLINKS` | `false` | Whether to follow symlinks inside `FOOTAGE_DIR` |
| `PUID` / `PGID` / `UMASK` | `99` / `100` / `002` | Ownership & permissions for `/data` (Unraid `nobody:users`) |
| `TZ` | `UTC` | Container timezone |

## Notes on Reverse Proxies & H.265 (HEVC)

- **Reverse Proxy (Nginx Proxy Manager / SWAG / Traefik):** Works over HTTP or HTTPS. `/api/events` sends `X-Accel-Buffering: no` for SSE live updates. Serving over HTTPS unlocks WebCodecs features like client-side trip layout encoding (`mergeLayout`) and reverse clip export in Chromium browsers.
- **H.265/HEVC playback:** Server-side thumbnails work in all browsers via `ffmpeg`. For playing H.265 dashcam video, use Safari, Edge, or Chrome with HEVC support enabled.

## Local Development & Testing

```bash
npm install
npm run build:selfhost
npm test

# Run locally against the bundled sample clips:
FOOTAGE_DIR=./public/demo DATA_DIR=./.local-data npm start
```

The original upstream TripFrame static site commands (`npm run dev`, `npm run build`, `npm run i18n:check`) also remain intact.

## License

[MIT](LICENSE) — Original copyright © 2026 [JJanyar](https://github.com/JJanyar/tripframe).
