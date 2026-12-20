import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isImeComposing } from '../../src/components/fields/FreeSearchInput/utils.ts';

describe('输入法组词判定', () => {
  it('事件带 isComposing 就算组词中（现代浏览器）', () => {
    assert.equal(isImeComposing({ isComposing: true, keyCode: 13 }), true);
  });

  it('老引擎只给 keyCode 229 也算组词中', () => {
    assert.equal(isImeComposing({ isComposing: false, keyCode: 229 }), true);
  });

  it('普通回车不是组词，照常提交', () => {
    assert.equal(isImeComposing({ isComposing: false, keyCode: 13 }), false);
  });
});
