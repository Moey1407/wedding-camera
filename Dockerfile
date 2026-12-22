# Test host: runs the Cloudflare Pages app with its local database and photo store.
# Data lives inside the container and is wiped when the Space restarts.
FROM node:22-slim
# the Workers runtime needs the system's certificate list to start
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
RUN useradd -m -u 1001 app || true
WORKDIR /app
COPY package.json ./
RUN npm install --no-audit --no-fund
COPY . .
RUN mkdir -p public/fonts \
 && cp node_modules/@fontsource/gloock/files/gloock-latin-400-normal.woff2 public/fonts/ \
 && cp node_modules/@fontsource/newsreader/files/newsreader-latin-400-normal.woff2 public/fonts/ \
 && cp node_modules/@fontsource/newsreader/files/newsreader-latin-400-italic.woff2 public/fonts/ \
 && npx wrangler pages functions build functions --outdir dist \
 && chown -R 1000:1000 /app
USER 1000
ENV EVENT_SLUG=naadira-muhammed NAME_A=Naadira NAME_B=Muhammed MONOGRAM="N&M" DEVELOP_AT=2027-03-14T09:00:00+02:00 PORT=7860 \
    TEST_MODE=1
EXPOSE 7860
CMD ["sh", "scripts/start.sh"]
