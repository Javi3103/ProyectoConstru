# 1) Compila la aplicación (y corre sus pruebas). Debian slim: los binarios nativos de Vite/TypeScript funcionan sin sorpresas.
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Sin VITE_API_URL el frontend llama a /api en su mismo origen: Nginx lo reenvía al gateway.
RUN npm test && npm run build

# 2) Sirve los archivos estáticos con Nginx por HTTPS (el micrófono del navegador solo funciona en HTTPS).
FROM nginx:1.27-alpine
RUN apk add --no-cache openssl
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY nginx/10-certificado.sh /docker-entrypoint.d/10-certificado.sh
# por si el repositorio se clonó en Windows con finales de línea CRLF
RUN sed -i 's/\r$//' /docker-entrypoint.d/10-certificado.sh /etc/nginx/templates/default.conf.template \
    && chmod +x /docker-entrypoint.d/10-certificado.sh
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80 443
