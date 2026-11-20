# Stage 1: Build the Next.js application
FROM node:22-alpine AS builder

RUN npm install -g pnpm@10.25.0

WORKDIR /app

# Copy dependency specifications
COPY package.json pnpm-lock.yaml ./

# Install all dependencies (including devDependencies for build)
# onlyBuiltDependencies in package.json whitelists esbuild/sharp/unrs-resolver
RUN pnpm install --frozen-lockfile

# Copy source code
COPY . .

# Build Next.js app in production mode
ENV NODE_ENV=production
ENV BACKEND_URL=http://backend:3000
ARG NEXT_PUBLIC_APP_URL=https://kstn.fit.iuh.edu.vn
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
ARG NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY=0x4AAAAAAGKch0HFuc0GTc7p
ENV NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY
ENV NEXT_TELEMETRY_DISABLED=1

RUN pnpm build

# Stage 2: Production runner (lightweight — no node_modules needed)
FROM node:22-alpine AS runner

RUN apk add --no-cache curl

WORKDIR /app

ENV NODE_ENV=production
ENV BACKEND_URL=http://backend:3000
ENV NEXT_PUBLIC_APP_URL=https://kstn.fit.iuh.edu.vn
ENV NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY=0x4AAAAAAGKch0HFuc0GTc7p
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=4000
ENV HOSTNAME=0.0.0.0

# Standalone bundle contains its own node_modules (only prod deps, tree-shaken)
COPY --from=builder /app/.next/standalone ./
# Static assets served by Next.js
COPY --from=builder /app/.next/static ./.next/static
# Public folder
COPY --from=builder /app/public ./public

EXPOSE 4000

# next.config.ts is baked into the standalone server — no separate copy needed
CMD ["node", "server.js"]
