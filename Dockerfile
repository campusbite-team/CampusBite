# syntax=docker/dockerfile:1
#
# CampusBite landing page.
#   docker build -t <hub-user>/campusbite-landing:latest \
#     --build-arg FIGMA_URL="https://www.figma.com/design/..." \
#     --build-arg BEHANCE_URL="https://www.behance.net/..." .
#   docker run -p 8080:8080 <hub-user>/campusbite-landing:latest
#
# Links are resolved at build time: the args below reach scripts/build-site.mjs
# as real environment variables, so no .env file is needed inside the image.

FROM node:22-alpine AS build
WORKDIR /app

COPY site ./site
COPY scripts/build-site.mjs ./scripts/

ARG FIGMA_URL=""
ARG BEHANCE_URL=""
RUN node scripts/build-site.mjs

FROM nginx:1.27-alpine AS runtime

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]
