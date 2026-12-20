import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CATEGORY_PARAM_CODEC,
  KEY_LIST_PARAM_CODEC,
  NONE_SELECTED_PARAM,
  createChoiceParamCodec,
} from '../../src/utils/filter-query.ts';

describe('单选取值的编解码', () => {
  const codec = createChoiceParamCodec(['all', 'week', 'date'], 'all');

  it('缺参数回落缺省档', () => {
    assert.equal(codec.decode(null), 'all');
  });

  it('认得的档位原样读回，认不得的（手改坏的链接）回落缺省档', () => {
    assert.equal(codec.decode('week'), 'week');
    assert.equal(codec.decode('bogus'), 'all');
  });

  it('缺省档不写进地址栏', () => {
    assert.equal(codec.encode('all'), '');
    assert.equal(codec.encode('week'), 'week');
  });
});

describe('分类多选的编解码', () => {
  it('没写参数是「全选」，写 `*` 才是「一个都没勾」', () => {
    assert.equal(CATEGORY_PARAM_CODEC.decode(null), null);
    assert.deepEqual(CATEGORY_PARAM_CODEC.decode(NONE_SELECTED_PARAM), []);
    assert.equal(CATEGORY_PARAM_CODEC.encode(null), '');
    assert.equal(CATEGORY_PARAM_CODEC.encode([]), NONE_SELECTED_PARAM);
  });

  it('带中文、空格、冒号的分类键编码后能原样读回', () => {
    const keys = ['语法 · 时态', '写作: 结构', 'App'];

    assert.deepEqual(
      CATEGORY_PARAM_CODEC.decode(CATEGORY_PARAM_CODEC.encode(keys)),
      keys,
    );
  });

  it('走一遍 URLSearchParams 仍然还原同一组键', () => {
    const keys = ['语法', '时态'];
    const params = new URLSearchParams();

    params.set('category', CATEGORY_PARAM_CODEC.encode(keys));

    assert.deepEqual(
      CATEGORY_PARAM_CODEC.decode(params.get('category')),
      keys,
    );
  });
});

describe('类型多选的编解码', () => {
  it('空选择不写参数，读回来就是全部', () => {
    assert.equal(KEY_LIST_PARAM_CODEC.encode([]), '');
    assert.deepEqual(KEY_LIST_PARAM_CODEC.decode(null), []);
  });

  it('多选键链原样往返', () => {
    const kinds = ['note', 'error'];

    assert.deepEqual(
      KEY_LIST_PARAM_CODEC.decode(KEY_LIST_PARAM_CODEC.encode(kinds)),
      kinds,
    );
  });
});
