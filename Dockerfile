# ─────────────────────────────────────────────────────────────────────────────
# Stage 1: Builder
# Purpose: Install ALL dependencies (including devDependencies) and compile
#          TypeScript source to JavaScript in the /app/dist directory.
# This stage is discarded after compilation — it never ships to production.
# ─────────────────────────────────────────────────────────────────────────────
FROM node:18-alpine AS builder

# Set working directory
WORKDIR /app

# Copy package manifests first to leverage Docker layer caching.
# If package.json hasn't changed, this layer is reused on subsequent builds.
COPY package*.json ./

# Install ALL dependencies (including devDependencies like typescript, ts-jest)
RUN npm ci

# Copy the TypeScript source code
COPY tsconfig.json ./
COPY src/ ./src/

# Compile TypeScript → JavaScript (output to /app/dist)
RUN npm run build

# ─────────────────────────────────────────────────────────────────────────────
# Stage 2: Production
# Purpose: Create a minimal, secure production image containing ONLY:
#   - Compiled JavaScript (copied from builder's /app/dist)
#   - Production-only node_modules (no TypeScript compiler, no test tools)
#   - The official Node.js Alpine runtime
#
# Result: Significantly smaller image with a reduced attack surface.
# ─────────────────────────────────────────────────────────────────────────────
FROM node:18-alpine

# Install curl for the Docker health check command
RUN apk add --no-cache curl

# Set working directory
WORKDIR /app

# Copy package manifests
COPY package*.json ./

# Install ONLY production dependencies — no devDependencies shipped
RUN npm ci --omit=dev

# Copy compiled JavaScript from the builder stage
COPY --from=builder /app/dist ./dist

# Set production environment
ENV NODE_ENV=production

# Expose the application port (matches PORT env var)
EXPOSE 3000

# Start the compiled application
CMD ["node", "dist/server.js"]
