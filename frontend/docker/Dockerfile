# Stage 1: Build the Next.js application
FROM node:22-alpine AS builder

RUN npm install -g pnpm

WORKDIR /app

# Copy dependency specifications
COPY package.json pnpm-lock.yaml ./

# Install all dependencies (including devDependencies for build)
RUN pnpm install --frozen-lockfile --ignore-scripts --config.minimum-release-age=0

# Copy source code
COPY . .

# Build Next.js app in production mode
ENV NODE_ENV=production
ENV BACKEND_URL=http://backend:3000
ENV NEXT_TELEMETRY_DISABLED=1

RUN pnpm build

# Stage 2: Production runner
FROM node:22-alpine AS runner

RUN npm install -g pnpm
RUN apk add --no-cache curl

WORKDIR /app

ENV NODE_ENV=production
ENV BACKEND_URL=http://backend:3000
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=4000

# Copy package info and install only production dependencies
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --prod --frozen-lockfile --ignore-scripts --config.minimum-release-age=0

# Copy build artifacts and public assets
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/next.config.ts ./next.config.ts

EXPOSE 4000

CMD ["pnpm", "start", "-p", "4000"]
