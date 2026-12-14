FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build
ENV NODE_ENV=production STORAGE_DIR=/data/storage
EXPOSE 3000
CMD ["sh", "-c", "node scripts/migrate.mjs && npx next start -p ${PORT:-3000}"]
