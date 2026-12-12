FROM node:24-alpine AS build
WORKDIR /app/frontend
RUN npm install -g pnpm@10
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY .figma/make/site.json .figma/make/site.json
COPY index.html tsconfig.json vite.config.ts vite.studio.config.ts ./
COPY src src
COPY studio studio
COPY public public
ARG VITE_RTMP_PORT=1936
ARG VITE_RTMP_URL
ARG VITE_STUDIO_URL
ARG VITE_MEDIARY_URL
RUN pnpm run build && pnpm run build:studio
FROM nginx:alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/frontend/dist /usr/share/nginx/html
COPY --from=build /app/frontend/studio/dist /usr/share/nginx/studio
