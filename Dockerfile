FROM node:22-trixie-slim

ENV BLOOD_VERSION=0.0.28 \
    BLOOD_DB=/tmp/blood-db

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    git \
    clang \
    && rm -rf /var/lib/apt/lists/*

RUN set -eux; \
    case "$(uname -m)" in \
        x86_64) host=linux-x86_64 ;; \
        aarch64) host=linux-arm64 ;; \
        *) echo "unsupported architecture: $(uname -m)" >&2; exit 1 ;; \
    esac; \
    tmp=$(mktemp -d); \
    archive="blood-${BLOOD_VERSION}-${host}.tar.gz"; \
    base="https://github.com/anomalyco/blood/releases/download/v${BLOOD_VERSION}"; \
    curl -fsSL "${base}/${archive}" -o "${tmp}/${archive}"; \
    curl -fsSL "${base}/SHA256SUMS.txt" -o "${tmp}/SHA256SUMS.txt"; \
    cd "${tmp}"; \
    grep "  ${archive}\$" SHA256SUMS.txt > archive.sha256; \
    sha256sum -c archive.sha256; \
    mkdir install; \
    tar -xzf "${archive}" -C install; \
    test -x install/blood; \
    test -s install/std-store/sysroot.k2; \
    mv install /opt/blood; \
    ln -s /opt/blood/blood /usr/local/bin/blood; \
    cd /; \
    rm -rf "${tmp}"

WORKDIR /app
RUN chown -R node:node /app
USER node

COPY --chown=node:node package.json package-lock.json ./
RUN npm ci

COPY --chown=node:node . .
RUN cd blood && blood load --stage-only . && cd .. && npm run build

ENV NODE_ENV=production \
    BLOOD_WEBGIS_HOST=0.0.0.0 \
    PORT=8787

EXPOSE 8787

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:8787/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server/index.js"]
