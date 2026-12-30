# Basis-Images per Digest festgeschrieben; Renovate kann die Digests per Merge Request anheben.
FROM node:26-trixie-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e AS deps
WORKDIR /src
COPY package.json package-lock.json ./
# Hinter einem TLS-prüfenden Proxy: docker build --secret id=ca,src=<CA-Datei> (landet nicht im Image)
RUN --mount=type=secret,id=ca \
  sh -c 'if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; npm ci --ignore-scripts'
COPY . .
RUN npx nuxt prepare

FROM deps AS build
ENV NODE_ENV=production
RUN npm run build

FROM gcr.io/distroless/nodejs26-debian13:nonroot@sha256:1999add58ac3e8267655ac284abb7a518edd4bc39c2d41fa77beb50844421661 AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /src/.output ./.output
COPY --from=build /src/dist/migrate.mjs ./migrate.mjs
COPY --from=build /src/drizzle ./drizzle
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD ["/nodejs/bin/node", "-e", "fetch('http://127.0.0.1:' + (process.env.NITRO_PORT || 3000) + '/api/health/live').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD [".output/server/index.mjs"]
