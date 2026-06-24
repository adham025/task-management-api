# ---------- Build stage ----------
FROM node:20-alpine AS build
WORKDIR /app

# Install all deps (incl. dev) to compile TypeScript.
COPY package*.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# Prune to production-only dependencies for the runtime image.
RUN npm prune --omit=dev

# ---------- Runtime stage ----------
FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

# Run as the built-in non-root "node" user for a smaller attack surface.
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package*.json ./

USER node
EXPOSE 3000

# Migrations run on boot via DB_RUN_MIGRATIONS=true (set in docker-compose).
CMD ["node", "dist/server.js"]
