# Build from the repository root with --build-arg APP_REVISION=<commit SHA>.
FROM node:22-alpine AS build
RUN apk add --no-cache openssl && corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY backend/package.json ./backend/
COPY backend/prisma ./backend/prisma/
RUN pnpm install --frozen-lockfile --filter campusbite-api --ignore-scripts
COPY backend/tsconfig.json ./backend/
COPY backend/src ./backend/src
RUN pnpm --dir backend db:generate && pnpm --dir backend build

FROM node:22-alpine
RUN apk add --no-cache openssl
WORKDIR /app/backend
COPY --from=build /app/node_modules /app/node_modules
COPY --from=build /app/backend/node_modules ./node_modules
COPY --from=build /app/backend/dist ./dist
COPY --from=build /app/backend/prisma ./prisma
COPY backend/deploy/start.mjs ./deploy/
ARG RENDER_GIT_COMMIT
ARG APP_REVISION=${RENDER_GIT_COMMIT}
ENV NODE_ENV=production APP_REVISION=${APP_REVISION}
LABEL org.opencontainers.image.revision=${APP_REVISION}
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=45s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "deploy/start.mjs"]
