# Build from the repository root: docker build -f backend/Dockerfile .
FROM node:22-alpine AS build
RUN apk add --no-cache openssl && corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY backend/package.json ./backend/
COPY backend/prisma ./backend/prisma/
RUN pnpm install --frozen-lockfile --filter campusbite-api --ignore-scripts
COPY backend/tsconfig.json ./backend/
COPY backend/src ./backend/src
RUN pnpm db:generate && pnpm --dir backend build

FROM node:22-alpine
RUN apk add --no-cache openssl
WORKDIR /app/backend
ENV NODE_ENV=production
COPY --from=build /app/node_modules /app/node_modules
COPY --from=build /app/backend/node_modules ./node_modules
COPY --from=build /app/backend/dist ./dist
EXPOSE 3000
CMD ["node", "dist/main.js"]
