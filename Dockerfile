# Builds the game, then keeps only the built files and the server.
FROM --platform=$BUILDPLATFORM node:26-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-fund
COPY . .
RUN npm run check:build

FROM node:26-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e
WORKDIR /app
COPY server server
COPY --from=build /app/dist dist
USER 1000:1000
ENV NODE_ENV=production
EXPOSE 8080
# Node itself refuses to read other files, write anything or start other programs.
CMD ["node", "--permission", "--allow-net", "--allow-fs-read=/app", "server/main.mjs"]
