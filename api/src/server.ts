import { config } from './config.js';
import { connectDb, disconnectDb } from './db.js';
import { createApp } from './app.js';

await connectDb(config.MONGODB_URI);

const server = createApp().listen(config.PORT, config.HOST, () => {
  console.log(JSON.stringify({ event: 'listening', host: config.HOST, port: config.PORT }));
});

function shutdown(): void {
  server.close(() => {
    void disconnectDb().then(() => process.exit(0));
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
