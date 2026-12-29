import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import {
  isAssetRequest,
  pruneStaleAssets,
  resolveAssetContentType,
  resolveAssetFilePath,
} from '../../server/shared/assets.ts';

const HOUR_MS = 60 * 60 * 1000;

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
});

describe('上一版产物清理', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'dashboard-assets-'));

  after(() => {
    rmSync(dir, { force: true, recursive: true });
  });

  it('删掉构建开始前写的文件，本次写出的与更深目录同一口径', () => {
    const assetsDir = path.join(dir, 'assets');
    const nestedDir = path.join(assetsDir, 'chunks');

    mkdirSync(nestedDir, { recursive: true });

    const builtAt = Date.now();
    const stale = path.join(assetsDir, 'old-hash.js');
    const fresh = path.join(assetsDir, 'new-hash.js');
    const nestedStale = path.join(nestedDir, 'old-hash.css');

    for (const file of [stale, fresh, nestedStale]) {
      writeFileSync(file, '');
    }

    const old = new Date(builtAt - HOUR_MS);
    utimesSync(stale, old, old);
    utimesSync(nestedStale, old, old);

    const removed = pruneStaleAssets(dir, builtAt);

    assert.deepEqual(removed.toSorted(), ['old-hash.css', 'old-hash.js']);
    assert.equal(existsSync(stale), false);
    assert.equal(existsSync(nestedStale), false);
    assert.equal(existsSync(fresh), true);
  });

  it('mtime 正好等于构建开始时刻的文件保留（不算上一版）', () => {
    const own = mkdtempSync(path.join(tmpdir(), 'dashboard-assets-equal-'));
    const assetsDir = path.join(own, 'assets');

    mkdirSync(assetsDir, { recursive: true });

    const builtAt = Date.now();
    const file = path.join(assetsDir, 'same-ms.js');
    const sameMs = new Date(builtAt);

    writeFileSync(file, '');
    utimesSync(file, sameMs, sameMs);

    assert.deepEqual(pruneStaleAssets(own, builtAt), []);
    assert.equal(existsSync(file), true);

    rmSync(own, { force: true, recursive: true });
  });

  it('没有 assets 目录时什么都不做', () => {
    assert.deepEqual(pruneStaleAssets(path.join(dir, 'missing'), Date.now()), []);
  });
});