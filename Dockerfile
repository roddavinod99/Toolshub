# Dockerfile
# Devstackio Tools — hybrid static + API server in a reproducible image.
# Build:  docker build -t devstackio-tools .
# Run:    docker run -d -p 9876:9876 --name devstackio devstackio-tools

FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY . .
EXPOSE 9876
ENV PORT=9876
ENV NAGER_API=https://date.nager.at/api/v4
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD wget -qO- http://localhost:9876/api/health || exit 1
CMD ["node", "server.js"]
