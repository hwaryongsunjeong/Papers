# syntax=docker/dockerfile:1
FROM node:26.13.1-bookworm-slim@sha256:0042e17d232a87a2cd485be1da7900fca4d10a4ad11b29e9285da1d2e54798c9 AS base
WORKDIR /app
RUN npm install --global pnpm@10.33.2

# 소스 변경과 관계없이 lockfile이 같으면 의존성 다운로드 계층을 재사용한다.
FROM base AS dependencies
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch --frozen-lockfile

FROM dependencies AS build
ENV NEXT_PUBLIC_API_MODE=server \
    NEXT_PUBLIC_IDENTITY_API_URL=/api/identity \
    NEXT_PUBLIC_DOCUMENT_API_URL=/api/document
COPY apps/papers_web ./apps/papers_web
COPY apps/deliverables ./apps/deliverables
COPY apps/storybook ./apps/storybook
COPY apps/lms_web ./apps/lms_web
COPY packages ./packages
COPY README.md .env.example ./
COPY contracts ./contracts
COPY docs/SPEC.md ./docs/SPEC.md
COPY docs/product ./docs/product
COPY tracks/fullstack/docs/deliverables ./tracks/fullstack/docs/deliverables
COPY tracks/infra/docs ./tracks/infra/docs
COPY apps/document/PARENT_MAIL_API.md apps/document/LEARNING_REPORTS.md ./apps/document/
RUN pnpm install --offline --frozen-lockfile
RUN pnpm --filter "@papers/web..." run build

RUN pnpm --filter @papers/storybook run build

FROM node:26.13.1-bookworm-slim@sha256:0042e17d232a87a2cd485be1da7900fca4d10a4ad11b29e9285da1d2e54798c9 AS runtime
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
WORKDIR /app/apps/papers_web
COPY --from=build --chown=node:node /app/node_modules /app/node_modules
COPY --from=build --chown=node:node /app/apps/papers_web/node_modules ./node_modules
COPY --from=build --chown=node:node /app/apps/papers_web/.next ./.next
COPY --from=build --chown=node:node /app/apps/storybook/storybook-static /app/apps/storybook/storybook-static
COPY --from=build --chown=node:node /app/apps/deliverables/dist /app/apps/deliverables/dist
COPY --from=build --chown=node:node /app/apps/papers_web/public ./public
COPY --from=build --chown=node:node /app/apps/papers_web/data ./data
COPY --from=build --chown=node:node /app/apps/papers_web/package.json ./package.json
COPY --from=build --chown=node:node /app/packages /app/packages
USER node
EXPOSE 3000
CMD ["node", "node_modules/next/dist/bin/next", "start", "-H", "0.0.0.0"]
