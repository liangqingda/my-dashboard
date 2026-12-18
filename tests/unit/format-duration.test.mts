import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { formatDuration } from '../../src/utils/format.ts';

describe('时长文案：瓦片与播放器共用一份', () => {
  it('不满一小时只排分:秒，秒数补零', () => {
    assert.equal(formatDuration(0), '00:00');
    assert.equal(formatDuration(9), '00:09');
    assert.equal(formatDuration(70), '01:10');
    assert.equal(formatDuration(599), '09:59');
    assert.equal(formatDuration(3540), '59:00');
  });

  it('满一小时补小时位，例 1:58:20', () => {
    assert.equal(formatDuration(7100), '1:58:20');
    assert.equal(formatDuration(3600), '1:00:00');
    assert.equal(formatDuration(86_400), '24:00:00');
  });

  it('小数秒向下取整，非法值按 0 处理', () => {
    assert.equal(formatDuration(59.9), '00:59');
    assert.equal(formatDuration(-1), '00:00');
    assert.equal(formatDuration(Number.NaN), '00:00');
    assert.equal(formatDuration(Number.POSITIVE_INFINITY), '00:00');
  });
});
