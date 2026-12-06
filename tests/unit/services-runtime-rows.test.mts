import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  toRuntimeRows,
  toRuntimeUnavailableRow,
} from '../../src/pages/Services/utils.ts';
import type { RuntimeInfo } from '../../src/services/types.ts';

/** 一份「全部就绪」的运行时信息：preview 走 https 域名、入口层三项都在 */
const healthyInfo: RuntimeInfo = {
  host: {
    mode: 'preview',
    port: 4173,
    https: true,
    origin: 'https://dashboard.com',
  },
  entry: {
    domain: 'dashboard.com',
    httpsPort: true,
    httpPort: true,
    certificate: true,
  },
};

describe('服务页的运行时条目', () => {
  it('宿主 / agent / 入口三条，端口与访问来源都写进说明', () => {
    const rows = toRuntimeRows(healthyInfo, true);

    assert.deepEqual(
      rows.map((row) => row.key),
      ['host', 'agent', 'entry'],
    );
    assert.deepEqual(rows[0].ports, [{ label: '4173' }]);
    assert.equal(rows[0].status.tone, 'ok');
    assert.match(rows[0].description, /预览服务/);
    assert.match(rows[0].description, /https:\/\/dashboard\.com/);
    assert.deepEqual(rows[1].status, { label: '在线', tone: 'ok' });
    assert.deepEqual(rows[1].ports, [{ label: '8787' }]);
    assert.deepEqual(rows[2].status, { label: '就绪', tone: 'ok' });
    assert.equal(rows[2].name, '入口 dashboard.com');
  });

  it('agent 离线时只影响 agent 那一行', () => {
    const rows = toRuntimeRows(healthyInfo, false);

    assert.deepEqual(rows[1].status, { label: '离线', tone: 'danger' });
    assert.equal(rows[0].status.tone, 'ok');
    assert.equal(rows[2].status.tone, 'ok');
  });

  it('入口层全缺 / 部分缺失分开报：部分给 warn，全缺给 muted', () => {
    const partial = toRuntimeRows(
      { ...healthyInfo, entry: { ...healthyInfo.entry, certificate: false } },
      true,
    );
    const missing = toRuntimeRows(
      {
        ...healthyInfo,
        entry: {
          domain: null,
          httpsPort: false,
          httpPort: false,
          certificate: false,
        },
      },
      true,
    );

    assert.deepEqual(partial[2].status, { label: '部分缺失', tone: 'warn' });
    assert.deepEqual(partial[2].ports, [
      { label: '443 转发', ok: true },
      { label: '80 跳转', ok: true },
    ]);
    assert.deepEqual(partial[2].checks, [{ label: '证书', ok: false }]);
    assert.deepEqual(missing[2].status, { label: '未启用', tone: 'muted' });
    assert.equal(missing[2].name, '入口');
  });

  it('host.origin 为空时用本机端口兜底', () => {
    const rows = toRuntimeRows(
      { ...healthyInfo, host: { ...healthyInfo.host, origin: '' } },
      true,
    );

    assert.match(rows[0].description, /http:\/\/127\.0\.0\.1:4173/);
  });

  it('读不到运行时信息时返回空数组，兜底条目如实写出失败原因', () => {
    assert.deepEqual(toRuntimeRows(null, true), []);

    const fallback = toRuntimeUnavailableRow('请求失败（HTTP 404）');

    assert.deepEqual(fallback.status, { label: '不可用', tone: 'muted' });
    assert.match(fallback.description, /HTTP 404/);
  });
});