# Stage 1: Build the TripFrame self-hosted web app (app-only, no marketing site/blog)
FROM node:22-alpine AS builder

WORKDIR /build

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY app ./app
COPY src ./src
COPY public/favicon.ico \
     public/favicon.svg \
     public/apple-touch-icon.png \
     public/icon-192.png \
     public/icon-512.png \
     public/icon-maskable-512.png \
     public/site.webmanifest \
     ./public/
COPY public/flags ./public/flags
COPY vite.selfhost.config.js ./vite.selfhost.config.js

RUN npm run build:selfhost

# Stage 2: Minimal runtime with Node.js, ffmpeg (cached thumbnails), and Unraid PUID/PGID support
FROM node:22-alpine AS runtime

LABEL org.opencontainers.image.title="TripFrame Self-Hosted" \
      org.opencontainers.image.description="Self-hosted TripFrame dashcam footage viewer with automatic folder ingestion for Unraid/Docker. Based on JJanyar/tripframe (MIT)." \
      org.opencontainers.image.source="https://github.com/CodeChris-89/tripframe-selfhosted" \
      org.opencontainers.image.url="https://github.com/CodeChris-89/tripframe-selfhosted" \
      org.opencontainers.image.licenses="MIT"

RUN apk add --no-cache ffmpeg su-exec tzdata

WORKDIR /app

COPY --from=builder /build/dist ./dist
COPY server ./server
COPY package.json LICENSE ./
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh && mkdir -p /footage /data

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8080 \
    FOOTAGE_DIR=/footage \
    DATA_DIR=/data \
    DIST_DIR=/app/dist \
    LIBRARY_NAME="Dashcam Footage" \
    SCAN_INTERVAL_SEC=30 \
    WATCH_ENABLED=true \
    SETTLE_SECONDS=3 \
    SERVER_THUMBS=true \
    THUMB_CONCURRENCY=2 \
    AUTH_ENABLED=true \
    PUID=99 \
    PGID=100 \
    UMASK=002

EXPOSE 8080
VOLUME ["/footage", "/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:${PORT}/api/health || exit 1

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
CMD ["node", "/app/server/index.js"]
