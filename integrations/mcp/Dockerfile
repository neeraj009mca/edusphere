FROM node:22.22.0-alpine
WORKDIR /app
COPY integrations/mcp/package*.json ./integrations/mcp/
RUN npm ci --prefix integrations/mcp --omit=dev --no-audit --no-fund
COPY integrations/mcp/*.mjs ./integrations/mcp/
COPY .agents/skills/edusphere-operations-brief/assets/operations-brief.md ./.agents/skills/edusphere-operations-brief/assets/operations-brief.md
USER node
EXPOSE 3001
CMD ["node", "integrations/mcp/http.mjs"]
