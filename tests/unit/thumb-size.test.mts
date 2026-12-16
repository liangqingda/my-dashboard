import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { thumbSizeFor, THUMB_SIZE_TIERS } from '../../src/utils/thumb-size.ts';
import {
  normalizeThumbSize,
  THUMB_SIZE_TIERS as SERVER_THUMB_SIZE_TIERS,
} from '../../scripts/server/files/files-thumbs.ts';

describe('缩略图档位：前端选档与后端出图同一份名单', () => {
  it('两处档位同值', () => {
    assert.deepEqual([...THUMB_SIZE_TIERS], [...SERVER_THUMB_SIZE_TIERS]);
  });

  it('按瓦片宽度 × 设备像素比向上取档', () => {
    assert.equal(thumbSizeFor(120, 1), 128);
    assert.equal(thumbSizeFor(120, 2), 256);
    assert.equal(thumbSizeFor(150, 2), 384);
    assert.equal(thumbSizeFor(180, 2), 384);
    assert.equal(thumbSizeFor(240, 2), 512);
    assert.equal(thumbSizeFor(300, 2), 512);
    assert.equal(thumbSizeFor(300, 3), 512);
  });

  it('请求尺寸不在名单里时落回缺省档', () => {
    assert.equal(normalizeThumbSize(undefined), 512);
    assert.equal(normalizeThumbSize(199), 512);
    assert.equal(normalizeThumbSize(256), 256);
    assert.equal(normalizeThumbSize(512), 512);
  });
});
