FROM node:24-bookworm
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci && npx playwright install --with-deps chromium firefox webkit
COPY . .
ENV METAFLOW_HOST=0.0.0.0 METAFLOW_ACCOUNT_DB=sqlite METAFLOW_PORT=4180 METAFLOW_DB_PATH=/app/var/metaflow.sqlite METAFLOW_ARTIFACTS=/app/artifacts/service-runs METAFLOW_QUALITY_ARTIFACTS=/app/artifacts/quality
EXPOSE 4180
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD node -e "fetch('http://127.0.0.1:4180/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["npm","run","start"]
