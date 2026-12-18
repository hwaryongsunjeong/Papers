# syntax=docker/dockerfile:1
FROM node:26.13.1-bookworm-slim@sha256:0042e17d232a87a2cd485be1da7900fca4d10a4ad11b29e9285da1d2e54798c9 AS base
WORKDIR /app
RUN npm install --global pnpm@10.33.2

# 소스 변경과 관계없이 lockfile이 같으면 의존성 다운로드 계층을 재사용한다.
FROM base AS dependencies
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch --frozen-lockfile

FROM dependencies AS build
COPY apps/lms_api ./apps/lms_api
COPY packages ./packages
RUN pnpm install --offline --frozen-lockfile
RUN pnpm --filter "@papers/lms-api..." run build

FROM node:26.13.1-bookworm-slim@sha256:0042e17d232a87a2cd485be1da7900fca4d10a4ad11b29e9285da1d2e54798c9 AS runtime
ENV NODE_ENV=production PORT=4030 HOST=0.0.0.0
WORKDIR /app/apps/lms_api
COPY --from=build --chown=node:node /app/node_modules /app/node_modules
COPY --from=build --chown=node:node /app/apps/lms_api/node_modules ./node_modules
COPY --from=build --chown=node:node /app/apps/lms_api/dist ./dist
COPY --from=build --chown=node:node /app/apps/lms_api/migrations ./migrations
COPY --from=build --chown=node:node /app/apps/lms_api/seed ./seed
COPY --from=build --chown=node:node /app/apps/lms_api/package.json ./package.json
COPY --from=build --chown=node:node /app/packages /app/packages
COPY --from=build --chown=node:node /app/apps/lms_api/scripts/evaluate-absa.mjs /app/apps/lms_api/scripts/absa-cases.txt ./scripts/
USER node
EXPOSE 4030
CMD ["node", "dist/main.js"]
