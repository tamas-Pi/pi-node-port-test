FROM node:22-alpine

USER node
WORKDIR /app

COPY --chown=node:node index.js .

EXPOSE 8080

HEALTHCHECK --interval=2s --timeout=2s --start-period=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/health || exit 1

CMD ["node", "index.js"]
