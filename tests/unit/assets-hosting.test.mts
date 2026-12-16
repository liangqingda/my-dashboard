import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import {
  RETAIN_MS,
  isAssetRequest,
  isExpiredAsset,
  pruneExpiredAssets,
  resolveAssetContentType,
  resolveAssetFilePath,
} from '../../scripts/server/shared/assets.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('产物路径与类型', () => {
  it('只接管 /assets/ 下的请求', () => {
    assert.equal(isAssetRequest('/assets/index-abc.js'), true);
    assert.equal(isAssetRequest('/index.html'), false);
    assert.equal(isAssetRequest('/version.json'), false);
  });

  it('按扩展名给 Content-Type，未知的后缀按二进制', () => {
    assert.match(resolveAssetContentType('/x/index-abc.js'), /^text\/javascript/);
    assert.match(resolveAssetContentType('/x/index-abc.css'), /^text\/css/);
    assert.equal(resolveAssetContentType('/x/a.woff2'), 'font/woff2');
    assert.equal(resolveAssetContentType('/x/a.bin'), 'application/octet-stream');
  });

  it('去掉查询串后落成 dist/assets 下的真实路径', () => {
    assert.equal(
      resolveAssetFilePath('/repo/dist', '/assets/index-abc.js?v=1'),
      path.join('/repo/dist', 'assets', 'index-abc.js'),
    );
  });

  it('越界与坏编码一律不给路径（调用方按 404 处理，不能落到 SPA 回落）', () => {
    assert.equal(resolveAssetFilePath('/repo/dist', '/assets/../../etc/passwd'), null);
    assert.equal(resolveAssetFilePath('/repo/dist', '/assets/%E0%A4%A'), null);
  });

  it('保留窗口按 RETAIN_MS 算', () => {
    const now = 1_800_000_000_000;

    assert.equal(isExpiredAsset(now - DAY_MS, now), false);
    assert.equal(isExpiredAsset(now - RETAIN_MS - 1, now), true);
  });
});

describe('过期产物清理', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'dashboard-assets-'));

  after(() => {
    rmSync(dir, { force: true, recursive: true });
  });

  it('删掉超出窗口的文件、留下刚写的与更深的目录', () => {
    const assetsDir = path.join(dir, 'assets');
    const nestedDir = path.join(assetsDir, 'chunks');

    mkdirSync(nestedDir, { recursive: true });

    const now = Date.now();
    const stale = path.join(assetsDir, 'old-hash.js');
    const fresh = path.join(assetsDir, 'new-hash.js');
    const nestedStale = path.join(nestedDir, 'old-hash.css');

    for (const file of [stale, fresh, nestedStale]) {
      writeFileSync(file, '');
    }

    const old = new Date(now - RETAIN_MS - DAY_MS);
    utimesSync(stale, old, old);
    utimesSync(nestedStale, old, old);

    const removed = pruneExpiredAssets(dir, now);

    assert.deepEqual(removed.toSorted(), ['old-hash.css', 'old-hash.js']);
    assert.equal(existsSync(stale), false);
    assert.equal(existsSync(nestedStale), false);
    assert.equal(existsSync(fresh), true);
  });

  it('没有 assets 目录时什么都不做', () => {
    assert.deepEqual(pruneExpiredAssets(path.join(dir, 'missing'), Date.now()), []);
  });
});