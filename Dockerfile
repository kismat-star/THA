FROM node:24-bookworm-slim
WORKDIR /srv/tha
COPY package.json ./
RUN npm install --omit=dev
COPY . .
ARG THA_ORIGIN
ARG THA_INDEX=disabled
ENV NEXT_TELEMETRY_DISABLED=1 THA_DIR=/data THA_ORIGIN=$THA_ORIGIN THA_INDEX=$THA_INDEX
RUN npm run build && mkdir -p /data && chown -R node:node /data /srv/tha/.next-release
USER node
EXPOSE 3000
CMD ["node","node_modules/next/dist/bin/next","start","-H","0.0.0.0"]
