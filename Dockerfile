# Multi-stage build untuk optimasi production
# Node 26 (LTS until April 2029). Node 20 reached end of life in April 2026.
# Keep in step with node-version in .github/workflows/ci.yml.
FROM node:26-alpine AS builder

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies (termasuk devDependencies untuk build)
RUN npm ci

# Copy source code
COPY . .

# Set environment variables untuk build (bisa di-override via build args).
# VITE_SUPABASE_PUBLISHABLE_KEY = kunci publishable (sb_publishable_...). VITE_SUPABASE_ANON_KEY
# (kunci anon lama) hanya cadangan selama peralihan; kosongkan setelah kunci publishable terisi.
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_PUBLISHABLE_KEY
ARG VITE_SUPABASE_ANON_KEY

ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_PUBLISHABLE_KEY=$VITE_SUPABASE_PUBLISHABLE_KEY
ENV VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY

# Build aplikasi untuk production
RUN npm run build

# Production stage dengan Nginx
FROM nginx:alpine AS production

# Install curl untuk health check
RUN apk add --no-cache curl

# Create non-root user
RUN adduser -D -H -u 1001 appuser

# Copy built assets dari stage builder
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy konfigurasi nginx custom
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Update nginx config to remove user and pid directives
# pid is re-set via CMD -g flag to /tmp/nginx.pid for non-root compatibility
RUN sed -i '/user  nginx;/d' /etc/nginx/nginx.conf && \
  sed -i '/^pid/d' /etc/nginx/nginx.conf

# Change ownership of nginx directories
RUN chown -R appuser:appuser /var/cache/nginx /var/run /var/log/nginx /usr/share/nginx/html /etc/nginx/conf.d && \
  chmod -R 755 /usr/share/nginx/html

# Switch to non-root user
USER appuser

# Expose port
EXPOSE 8080

# Health check (nginx runs on 8080)
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:8080/ || exit 1

# Start nginx with custom PID location
CMD ["nginx", "-g", "pid /tmp/nginx.pid; daemon off;"] 