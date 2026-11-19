# Stage 1: Build the NestJS application
FROM node:22-alpine AS builder

# Install pnpm
RUN npm install -g pnpm@9

WORKDIR /app

# Copy dependency files
COPY package.json pnpm-lock.yaml ./

# Install all dependencies
RUN pnpm install --frozen-lockfile --ignore-scripts --config.minimum-release-age=0

# Copy the rest of the source code
COPY . .

# Build the project
RUN pnpm build

# Stage 2: Production runner
FROM node:22-alpine AS runner

# Install pnpm
RUN npm install -g pnpm@9

# Install curl/wget for health checks
RUN apk add --no-cache curl

WORKDIR /app

# Copy only production dependencies specifications
COPY package.json pnpm-lock.yaml ./

# Install only production dependencies
RUN pnpm install --prod --frozen-lockfile --ignore-scripts --config.minimum-release-age=0

# Copy build artifacts and bundled AI knowledge base from builder stage
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/knowledge-base ./knowledge-base

# Expose NestJS port
EXPOSE 3000

CMD ["node", "dist/main"]
