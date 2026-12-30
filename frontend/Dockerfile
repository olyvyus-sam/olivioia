FROM node:20-alpine AS base

WORKDIR /app

# Instala dependências
FROM base AS deps
RUN apk add --no-cache libc6-compat
COPY package.json ./
RUN npm install

# Build da aplicação
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
ARG NEXT_PUBLIC_API_URL=/api/v1
ARG NEXT_PUBLIC_MOY_INSTITUTIONAL=false
ARG NEXT_PUBLIC_MOY_ALLOW_INDEX=false
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
ENV NEXT_PUBLIC_MOY_INSTITUTIONAL=${NEXT_PUBLIC_MOY_INSTITUTIONAL}
ENV NEXT_PUBLIC_MOY_ALLOW_INDEX=${NEXT_PUBLIC_MOY_ALLOW_INDEX}
ENV NODE_OPTIONS="--dns-result-order=ipv4first"
RUN npm run build

# Imagem final de execução
FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs
RUN mkdir -p ./public

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000

CMD ["node", "server.js"]
