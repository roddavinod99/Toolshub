# Dockerfile
# Devstackio Tools — hybrid static + API server in a reproducible image.
#
# Build:  docker build -t devstackio-tools:<release-id> .
# Run:    docker run -d -p 9876:9876 --name devstackio devstackio-tools:<release-id>
# Check:  curl -fsS http://127.0.0.1:9876/api/health
#
# The runtime image holds the packaged release (dist/) and the production
# node_modules, and nothing else: no source checkout, no tests, no agent
# ledgers, no internal notes. .dockerignore is an allow-list, so the build
# context never contains them either.
#
# Node 26 is the Active LTS line (supported to April 2029). Node 20 reached
# end of life in April 2026 and must not be used.

# --- Stage 1: build the release -------------------------------------------
FROM node:26-alpine AS builder
WORKDIR /app

# Install from the lockfile, with dev dependencies: the packaging script
# is plain Node, but npm run package is the documented release step and
# the full install keeps the build reproducible against the lockfile.
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts && npm cache clean --force

# Copy only what the packager reads: the site trees, the root pages and
# the packaging script. .dockerignore keeps everything else out of the
# context, so this COPY cannot pick up a stray file.
COPY assets/ assets/
COPY tools/ tools/
COPY *.html ./
COPY robots.txt sitemap.xml llms.txt ads.txt server.js LICENSE ./
COPY tests/build/package-site.js tests/build/package-site.js

# Produce dist/ — the site, and nothing else (tests/build/package-site.js).
RUN npm run package

# --- Stage 2: runtime ------------------------------------------------------
FROM node:26-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    PORT=9876 \
    HOST=0.0.0.0 \
    STATIC_ROOT=/app/dist \
    NAGER_API=https://date.nager.at/api/v4

# Production dependencies only, straight from the lockfile.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

# The packaged release and the server that serves it. Owned by the
# unprivileged node user that the base image already provides.
COPY --from=builder --chown=node:node /app/dist ./dist
COPY --chown=node:node server.js ./

USER node
EXPOSE 9876

# The server binds 0.0.0.0 inside the container (HOST above) so the
# published port is reachable; the loopback default would make the port
# unreachable from outside the container's network namespace.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:9876/api/health || exit 1

CMD ["node", "server.js"]
