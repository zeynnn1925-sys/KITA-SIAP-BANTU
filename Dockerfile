# Multi-stage production build for KITA SIAP BANTU
FROM node:22-slim AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json vite.config.ts admin.html index.html tech.html ./
COPY scripts ./scripts
COPY src ./src
COPY server.ts ./
COPY server ./server

RUN npm run build

FROM node:22-slim AS runtime

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080
ENV TZ=Asia/Jakarta
ENV KSB_TRUST_PROXY=1
ENV KSB_DATA_DIR=/mnt/ksb-data

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/dist-server ./dist-server

RUN mkdir -p /mnt/ksb-data && chown -R node:node /app /mnt/ksb-data

USER node

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 8080) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist-server/server.mjs"]
