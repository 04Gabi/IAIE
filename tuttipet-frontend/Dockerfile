# 1) Compila o site. O Vite lê as variáveis VITE_* do ficheiro .env desta pasta.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN node docker/verificar-env.mjs && npm run build

# 2) Serve os ficheiros compilados e reencaminha /api para o backend.
FROM nginx:1.30-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
