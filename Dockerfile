# The web app with the Chromium it needs for Export PDF. Built by .github/workflows/image.yml.
# OpenSSL goes in before npm ci: Prisma downloads the engine that matches it
FROM node:24-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*

FROM base AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY . .
RUN npm run build && rm -rf .next/cache .next/dev
# tsx is not in the final image, so this script is compiled here
RUN npx esbuild scripts/create-admin.ts --bundle --platform=node --format=esm --packages=external --outfile=dist/create-admin.mjs
RUN npm prune --omit=dev --no-audit --no-fund

FROM base
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends chromium-headless-shell && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 TZ=Asia/Bangkok CHROME_PATH=/usr/bin/chromium-headless-shell
COPY --from=build /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/.next ./.next
COPY --from=build /app/dist ./dist
# prisma/ is kept so the same image can run `npx prisma migrate deploy`
COPY package.json next.config.ts prisma.config.ts tsconfig.json ./
COPY prisma ./prisma
USER node
EXPOSE 3002
CMD ["node_modules/.bin/next", "start", "-p", "3002"]
