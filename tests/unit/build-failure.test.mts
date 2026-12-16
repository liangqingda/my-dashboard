import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { resolveBuildFailure } from '../../scripts/server/build.ts';

describe('构建失败的提示文案', () => {
  it('输出里有 error 行时优先取它，而不是最后一行', () => {
    const output = [
      'vite v8.0.0 building for production...',
      'src/pages/Foo.tsx (12:5): error TS2322: Type string is not assignable',
      'ELIFECYCLE Command failed with exit code 2.',
    ].join('\n');

    assert.match(resolveBuildFailure(output), /TS2322/);
  });

  it('中文「错误」行同样优先', () => {
    const output = '解析失败\n错误：找不到模块 @/foo\n构建中止';

    assert.equal(resolveBuildFailure(output), '错误：找不到模块 @/foo');
  });

  it('全都没有 error 时取最后一行非空输出', () => {
    const output = 'start\nsomething odd\n\n';

    assert.equal(resolveBuildFailure(output), 'something odd');
  });

  it('超长的一行截断并加省略号', () => {
    const message = resolveBuildFailure(`error ${'x'.repeat(400)}`);

    assert.equal(message.length, 161);
    assert.ok(message.endsWith('…'));
  });

  it('输出为空时给空串，由调用方兜底', () => {
    assert.equal(resolveBuildFailure(''), '');
  });
});