import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildQueryUrl,
  decodeTrailKeys,
  encodeTrailKeys,
  readRawQueryParam,
} from '../../src/utils/route-query.ts';

/** 模拟「写地址栏 → 从地址栏读回」一整圈：buildQueryUrl 拼串，readRawQueryParam 取原值 */
const roundTrip = (keys: readonly string[]): string[] => {
  const href = buildQueryUrl('/page', '', 'path', encodeTrailKeys(keys));
  const query = href.slice(href.indexOf('?'));

  return decodeTrailKeys(readRawQueryParam(query, 'path'));
};

describe('键链的编解码', () => {
  it('中文原样留着，不做预编码', () => {
    assert.equal(encodeTrailKeys(['英语', '语法']), '英语,语法');
  });

  it('空键用 `-` 占位，读回来还是空串', () => {
    assert.equal(encodeTrailKeys(['', '英语']), '-,英语');
    assert.deepEqual(decodeTrailKeys('-,英语'), ['', '英语']);
  });

  it('两段以上键链经 buildQueryUrl 往返后仍按逗号分段', () => {
    const keys = ['category:database', 'category:database/表', 'backend/orm'];

    assert.deepEqual(roundTrip(keys), keys);
  });

  it('往返只编一次码：不出现 `%25`，分隔符还原后仍能切开', () => {
    const href = buildQueryUrl(
      '/page',
      '',
      'path',
      encodeTrailKeys(['英语', '语法']),
    );

    assert.equal(href.includes('%25'), false);
    assert.deepEqual(roundTrip(['英语', '语法']), ['英语', '语法']);
  });

  it('键里的百分号与空格经一次编码后原样读回', () => {
    assert.deepEqual(roundTrip(['50% off', 'a%2Cb']), ['50% off', 'a%2Cb']);
  });

  it('老链接（被二次编码过的键链）照样还原', () => {
    const oldSegment = ['英语', '语法']
      .map((key) => encodeURIComponent(key))
      .join(',');

    assert.deepEqual(decodeTrailKeys(oldSegment), ['英语', '语法']);
  });

  it('手工改坏的转义回落原段，不抛错', () => {
    assert.deepEqual(decodeTrailKeys('%E8'), ['%E8']);
    assert.deepEqual(decodeTrailKeys(null), []);
    assert.deepEqual(decodeTrailKeys(''), []);
  });
});
