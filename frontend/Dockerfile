# Stage 1: Build React / Vite / Tailwind SPA
FROM node:20-alpine AS build

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install --no-audit --no-fund

COPY . .
RUN npm run build && \
    if [ -f /app/dist/_shell.html ] && [ ! -f /app/dist/index.html ]; then \
      cp /app/dist/_shell.html /app/dist/index.html; \
    fi

# Stage 2: Serve static SPA + Reverse Proxy /api/ & /health via Nginx
FROM nginx:alpine

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
