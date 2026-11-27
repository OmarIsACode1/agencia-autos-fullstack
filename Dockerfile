FROM node:24-bookworm-slim AS frontend
WORKDIR /app
ENV MONGOMS_DISABLE_POSTINSTALL=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY vite.config.mjs ./
COPY client ./client
RUN npm run build

FROM node:24-bookworm-slim AS produccion
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY app.js server.js ./
COPY middleware ./middleware
COPY models ./models
COPY services ./services
COPY --from=frontend /app/dist ./dist
USER node
EXPOSE 3000
CMD ["node", "server.js"]
