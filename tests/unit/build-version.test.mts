import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DEV_BUILD_ID, VERSION_ROUTE, buildVersion } from '../../scripts/vite/build-version.ts';

/** 插件钩子既可以是函数也可以是 `{ handler }`，测试里统一取函数形态 */
const asHandler = (hook: unknown): ((...args: never[]) => unknown) | undefined =>
  typeof hook === 'function'
    ? (hook as (...args: never[]) => unknown)
    : (hook as { handler?: (...args: never[]) => unknown } | undefined)?.handler;

describe('构建标识', () => {
  it('构建时给一份非 dev 的新标识，dev 固定 dev', () => {
    const plugin = buildVersion();
    const onConfig = asHandler(plugin.config);

    assert.ok(onConfig);

    const built = onConfig({}, { command: 'build', mode: 'production' }) as {
      define: Record<string, string>;
    };
    const served = onConfig({}, { command: 'serve', mode: 'development' }) as {
      define: Record<string, string>;
    };

    const buildId = JSON.parse(built.define.__BUILD_ID__) as string;

    assert.match(buildId, /^[a-z0-9]+$/);
    assert.notEqual(buildId, DEV_BUILD_ID);
    assert.equal(JSON.parse(served.define.__BUILD_ID__), DEV_BUILD_ID);
  });

  it('版本端点固定是根目录的 version.json', () => {
    assert.equal(VERSION_ROUTE, '/version.json');
  });
});