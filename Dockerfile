# Stage 1: Builder
FROM node:22 AS builder
WORKDIR /app

RUN corepack enable && corepack prepare pnpm@10.33.0 --activate

# Copy workspace config and lockfile first (layer caching)
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

# Install all dependencies (including devDeps for build)
RUN pnpm install --frozen-lockfile

# Copy source
COPY tsconfig.base.json ./
COPY apps/api/ apps/api/
COPY apps/web/ apps/web/

# Build both apps
RUN pnpm build

# Stage 2: Runtime
FROM node:22-alpine AS runtime
WORKDIR /app

RUN corepack enable && corepack prepare pnpm@10.33.0 --activate

# Install build tools for native addons (better-sqlite3)
RUN apk add --no-cache python3 make g++

# Copy workspace config for production install
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

# Install production dependencies only
RUN pnpm install --frozen-lockfile --prod

# Remove build tools but keep libstdc++ for better-sqlite3 native addon
RUN apk add --no-cache libstdc++ && apk del python3 make g++

# Copy built artifacts from builder
COPY --from=builder /app/apps/api/dist apps/api/dist
COPY --from=builder /app/apps/web/dist apps/web/dist

# Create data directory for SQLite
RUN mkdir -p /data

ENV NODE_ENV=production
ENV PORT=3000
ENV DB_PATH=/data/todo.sqlite

EXPOSE 3000

CMD ["node", "apps/api/dist/index.js"]
