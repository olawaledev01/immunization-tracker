import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createApp } from './app';
import { Repository } from './db';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT ?? 3000);
const dbFile = process.env.DB_FILE ?? join(root, 'data', 'immunization.db');

const repo = new Repository(dbFile);
const app = createApp(repo, { staticDir: join(root, 'dist', 'client') });

const server = app.listen(port, () => {
  const mode = process.env.NODE_ENV === 'production' ? 'production' : 'development (UI on http://localhost:5173)';
  console.log(`API listening on http://localhost:${port}, ${mode}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close();
    repo.close();
    process.exit(0);
  });
}
