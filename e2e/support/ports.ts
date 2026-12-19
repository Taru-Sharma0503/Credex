/**
 * Ports used only by the e2e run. Chosen away from the dev defaults (3000 and
 * 4000) so tests can run while a normal dev server is up.
 */
const clientPort = 3210;
const apiPort = 4210;
const outboxPort = 4211;

export const E2E = {
  clientPort,
  apiPort,
  outboxPort,
  clientUrl: `http://localhost:${clientPort}`,
  apiUrl: `http://127.0.0.1:${apiPort}`,
  outboxUrl: `http://127.0.0.1:${outboxPort}`,
} as const;
