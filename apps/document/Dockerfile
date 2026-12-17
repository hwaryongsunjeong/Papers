# syntax=docker/dockerfile:1
FROM node:26.13.1-bookworm-slim@sha256:0042e17d232a87a2cd485be1da7900fca4d10a4ad11b29e9285da1d2e54798c9 AS base
WORKDIR /app
RUN npm install --global pnpm@10.33.2

# 소스 변경과 관계없이 lockfile이 같으면 의존성 다운로드 계층을 재사용한다.
FROM base AS dependencies
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch --frozen-lockfile

FROM dependencies AS build
COPY apps/document ./apps/document
COPY packages ./packages
RUN pnpm install --offline --frozen-lockfile
RUN pnpm --filter "@papers/document..." run build

FROM node:26.13.1-bookworm-slim@sha256:0042e17d232a87a2cd485be1da7900fca4d10a4ad11b29e9285da1d2e54798c9 AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends chromium fonts-noto-cjk && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production PORT=4020 HOST=0.0.0.0
WORKDIR /app/apps/document
COPY --from=build --chown=node:node /app/node_modules /app/node_modules
COPY --from=build --chown=node:node /app/apps/document/node_modules ./node_modules
COPY --from=build --chown=node:node /app/apps/document/dist ./dist
COPY --from=build --chown=node:node /app/apps/document/migrations ./migrations
COPY --from=build --chown=node:node /app/apps/document/migrations-v2 ./migrations-v2
COPY --from=build --chown=node:node /app/apps/document/catalog.json ./catalog.json
COPY --from=build --chown=node:node /app/apps/document/package.json ./package.json
COPY --from=build --chown=node:node /app/packages /app/packages
USER node
EXPOSE 4020
CMD ["node", "dist/main.js"]
