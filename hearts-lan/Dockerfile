FROM node:22-slim

WORKDIR /app

# Install minimal toolchain for sqlite3 native build fallback if prebuild isn't matched
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ curl \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund \
    && (node -e "require('sqlite3')" >/dev/null 2>&1 || (cd node_modules/sqlite3 && PATH="$PWD/../.bin:$PATH" sh -c 'prebuild-install -r napi || node-gyp rebuild'))

COPY server.js ./
COPY src ./src
COPY public ./public

RUN mkdir -p /data && chown -R node:node /app /data

USER node

ENV NODE_ENV=production \
    PORT=3000 \
    DB_PATH=/data/hearts.db \
    TRUST_PROXY=1

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD curl -fsS http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "server.js"]
