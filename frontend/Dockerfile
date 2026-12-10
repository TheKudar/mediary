FROM node:24-alpine AS build
WORKDIR /app/frontend
RUN npm install -g pnpm@10
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY .figma/make/site.json .figma/make/site.json
COPY index.html tsconfig.json vite.config.ts ./
COPY src src
COPY public public
ARG VITE_RTMP_PORT=1936
RUN VITE_RTMP_PORT=$VITE_RTMP_PORT pnpm run build
FROM nginx:alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/frontend/dist /usr/share/nginx/html
