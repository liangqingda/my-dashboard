import assert from 'node:assert/strict';
import { once } from 'node:events';
import http from 'node:http';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { createApi } from '../server/app.ts';

test('Express registers local routes before the agent proxy', async () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const server = http.createServer(createApi(root, 'dev'));

  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    const capabilities = await fetch(`${base}/api/capabilities`);
    /* 能力探测同时报宿主系统：隔空投送这类只在 macOS 出现的入口靠它收口 */
    assert.deepEqual(await capabilities.json(), {
      local: true,
      platform: process.platform,
    });

    const runtime = await fetch(`${base}/api/runtime`);
    const info = await runtime.json();
    assert.equal(info.host.mode, 'dev');
    assert.equal(info.host.origin, base);

    const missing = await fetch(`${base}/api/db/missing`);
    assert.equal(missing.status, 404);

    const build = await fetch(`${base}/api/build`, {
      method: 'POST',
      headers: { Origin: 'https://foreign.example' },
    });
    assert.equal(build.status, 403);

    const wrongScheme = await fetch(`${base}/api/build`, {
      method: 'POST',
      headers: { Origin: base.replace('http:', 'https:') },
    });
    assert.equal(wrongScheme.status, 403);

    const files = await fetch(`${base}/api/files`, { method: 'PUT' });
    assert.equal(files.status, 405);
  } finally {
    server.close();
    server.closeAllConnections();
  }
});
