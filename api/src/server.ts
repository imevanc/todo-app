import { pool } from "./db/client.js";
import { buildApp } from "./app.js";

const port = Number(process.env.API_PORT ?? 3000);

const app = buildApp(pool);

// Graceful shutdown: on SIGTERM/SIGINT (e.g. `docker compose down`), drain
// in-flight requests then close DB connections before exiting.
let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return; // ignore repeat signals while a shutdown is in flight
  shuttingDown = true;
  app.log.info(`received ${signal}, shutting down`);
  try {
    await app.close();
    await pool.end();
    process.exit(0);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => {
    void shutdown(signal);
  });
}

app
  .listen({ host: "0.0.0.0", port })
  .then((address) => {
    app.log.info(`api listening on ${address}`);
  })
  .catch((err) => {
    app.log.error(err);
    process.exit(1);
  });
