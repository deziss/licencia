FROM node:24-alpine AS base
RUN apk add --no-cache openssl
WORKDIR /app

# Production dependencies only
FROM base AS deps
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev

# Full install + build
FROM base AS build
COPY package.json package-lock.json* ./
RUN npm ci
COPY . .
RUN npm run build

# Final production image
FROM base AS production
ENV NODE_ENV=production

COPY --from=deps /app/node_modules ./node_modules
# Override Prisma with generated versions from the build stage.
# Prisma v5 splits output into two dirs: @prisma/client (JS/TS) + .prisma/client (engine)
COPY --from=build /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
# Copy prisma CLI from build (it's a devDep; needed for migrate deploy at startup)
COPY --from=build /app/node_modules/prisma ./node_modules/prisma
COPY --from=build /app/node_modules/.bin/prisma ./node_modules/.bin/prisma
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/package.json ./

EXPOSE 3000
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && node dist/src/main"]
