# The gateway image: the built dashboard and the gateway binary. Build it from the repository root,
# as deploy/docker-compose.yml does: docker compose -f deploy/docker-compose.yml build

# Node.js 24.24.0, inside the range dashboard/package.json allows.
FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS page
WORKDIR /src/dashboard
COPY dashboard/package.json dashboard/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY dashboard/ ./
RUN npm run build

FROM rust:1.95-slim-bookworm@sha256:d7482085ff5b415f84dba5647ae71606650bdef00db7aeb69f4b3d170c3e4082 AS gateway
WORKDIR /src/gateway
COPY gateway/ ./
RUN cargo build --release --locked

# No shell and no package manager; runs as user 65532.
FROM gcr.io/distroless/cc-debian12:nonroot@sha256:9dac0a79194e45a7da0158a9c6da57b217585af0786db3845d1f0ec1a0dd182f
WORKDIR /app
COPY --from=gateway /src/gateway/target/release/adl-gateway /app/adl-gateway
COPY --from=gateway /src/gateway/decision.json /app/decision.json
COPY --from=page /src/dashboard/dist /app/dist
ENV ADL_CONFIG=/app/config.json
EXPOSE 8080
ENTRYPOINT ["/app/adl-gateway"]
