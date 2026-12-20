import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  decodeTrailKeys,
  encodeTrailKeys,
} from '../../src/utils/route-query.ts';

describe('键链的编解码', () => {
  it('中文原样留着，不做预编码', () => {
    assert.equal(encodeTrailKeys(['英语', '语法']), '英语,语法');
  });

  it('空键用 `-` 占位，读回来还是空串', () => {
    assert.equal(encodeTrailKeys(['', '英语']), '-,英语');
    assert.deepEqual(decodeTrailKeys('-,英语'), ['', '英语']);
  });

  it('逗号与百分号转义后仍能原样读回', () => {
    const keys = ['a,b', '50%', '', 'a%2Cb'];

    assert.deepEqual(decodeTrailKeys(encodeTrailKeys(keys)), keys);
  });

  it('经 URLSearchParams 只编一次码：每个汉字 9 个字符，不出现 `%25`', () => {
    const url = new URLSearchParams({
      c: encodeTrailKeys(['英语', '语法']),
    }).toString();

    assert.equal(url.includes('%25'), false);
    assert.equal(url, 'c=%E8%8B%B1%E8%AF%AD%2C%E8%AF%AD%E6%B3%95');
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
