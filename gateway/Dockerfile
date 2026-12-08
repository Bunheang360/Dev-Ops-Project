# WorkSync gateway image: nginx serving the built React app and routing /api.
# Build from the repository root:  docker build -f gateway/Dockerfile .

# ---- 1. build the frontend ------------------------------------------------------
FROM node:22-alpine AS build
WORKDIR /app

# The gateway needs only the frontend and the shared package. npm tolerates the
# other workspaces in the lockfile being absent, so this image builds without
# any backend service present.
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY packages/service-kit/package.json packages/service-kit/
COPY frontend/package.json frontend/
RUN npm ci -w frontend -w packages/shared --ignore-scripts --no-audit --no-fund

COPY tsconfig.service.json ./
COPY packages/shared packages/shared
COPY frontend frontend
RUN npm run build -w frontend

# ---- 2. serve it ------------------------------------------------------------------
# The unprivileged variant runs nginx as a non-root user on port 8080.
# Mainline: nginx recommends it for most deployments, and it gets security
# fixes first (1.30.6 stable still has critical CVEs fixed in 1.31.x).
FROM nginxinc/nginx-unprivileged:1.31-alpine

# Pull in Alpine security fixes released after the base image was built, then
# drop back to the image's unprivileged nginx user.
USER root
RUN apk upgrade --no-cache
USER 101

# Where the services are. Defaults are the docker compose names; on Render set
# each to the service's https://….onrender.com URL. The image's entrypoint
# renders templates/upstreams.conf.template with these at start-up, and
# NGINX_ENTRYPOINT_LOCAL_RESOLVERS makes it export the container's DNS server
# as NGINX_LOCAL_RESOLVERS for the template's `resolver` line.
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1 \
    AUTH_SERVICE_URL=http://auth-service:4001 \
    ORGANIZATION_SERVICE_URL=http://organization-service:4002 \
    PROJECT_SERVICE_URL=http://project-service:4003 \
    DOCUMENT_SERVICE_URL=http://document-service:4004 \
    NOTIFICATION_SERVICE_URL=http://notification-service:4005

COPY gateway/nginx.conf /etc/nginx/nginx.conf
COPY gateway/proxy_common.conf /etc/nginx/proxy_common.conf
COPY gateway/upstreams.conf.template /etc/nginx/templates/upstreams.conf.template
COPY --from=build /app/frontend/dist /usr/share/nginx/html

EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
