# Worker de renderização (ffmpeg + resvg). Rode fora da Vercel: funções serverless não têm ffmpeg.
# Build a partir da RAIZ do repositório:
#   docker build -f workers/render/Dockerfile -t yas-render .
FROM node:22-bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg fonts-dejavu-core ca-certificates \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
ENV NODE_ENV=production \
    FONT_FILE=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf \
    RENDER_FPS=24 RENDER_WIDTH=1280 RENDER_HEIGHT=720

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY shared ./shared
COPY workers/render ./workers/render

CMD ["node", "workers/render/render.mjs", "--worker"]
