# The foodie API. Build it from the repository root: docker build -f server/Dockerfile .
# server/src/sync.js imports ../../src/records.js, which resolves `#places` through the root package.json,
# so the image keeps the repository layout: /app/package.json, /app/src and /app/server.
FROM node:22-alpine@sha256:2dcba0c1231f6aeb65339ab6c76a46f4c1e5f697de5a48243abdcbf50edbc498

ENV NODE_ENV=production
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY package.json /app/package.json
COPY src /app/src
COPY server/src ./src
COPY server/migrations ./migrations

USER node
EXPOSE 8080
CMD ["node", "src/main.js"]
