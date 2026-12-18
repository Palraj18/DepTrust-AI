FROM node:22-alpine@sha256:1314fb30ec37592d5845e5a160d522c0e680972aa534549940b8d73bde88481a AS build
WORKDIR /app
ENV NODE_OPTIONS=--max-old-space-size=384 RAYON_NUM_THREADS=2
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

FROM nginx:stable-alpine@sha256:8eb04fe3b385090e9aa02961f77398ad09b6bf33ab07f6669a5bb7acce22c0d3
COPY --from=build /app/dist /usr/share/nginx/html
COPY infra/nginx.production.conf /etc/nginx/nginx.conf
RUN nginx -t
USER 101:101
EXPOSE 8080
ENTRYPOINT ["nginx","-g","daemon off;"]
