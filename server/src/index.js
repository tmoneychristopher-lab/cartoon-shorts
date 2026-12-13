import { loadConfig } from './config.js'; import { buildApp } from './app.js';
const cfg = loadConfig(); const app = await buildApp(cfg, { logger: { level: cfg.prod ? 'info' : 'debug' } });
await app.listen({ port: cfg.port, host: cfg.host }); app.log.info(`Taowak AI Studio server on http://${cfg.host}:${cfg.port}`);
