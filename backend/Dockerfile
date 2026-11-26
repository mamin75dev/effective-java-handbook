# syntax=docker/dockerfile:1
FROM node:22.22.1-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --include=dev
COPY tsconfig.json ./
COPY src/ ./src/
RUN npm run build

FROM node:22.22.1-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4179 DATA_DIR=/app-data
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev && install -d -o node -g node /app-data
COPY --from=build --chown=node:node /app/dist ./dist
USER node
EXPOSE 4179
CMD ["node", "dist/main.js"]
