import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { cacheRoot, selectEvictions } from '../../scripts/vite/files-cache.ts';

describe('files-cache 的缓存落点', () => {
  it('落在 ~/Library/Caches/my-dashboard 下，不落临时目录', () => {
    const dir = cacheRoot('wallpaper-assets');

    assert.match(dir, /\/Library\/Caches\/my-dashboard\/wallpaper-assets$/);
    assert.doesNotMatch(dir, /\/var\/folders\//);
  });
});

describe('selectEvictions 的淘汰顺序', () => {
  it('没超预算就一条都不删', () => {
    assert.deepEqual(
      selectEvictions(
        [
          { name: 'a', bytes: 10, usedAt: 1 },
          { name: 'b', bytes: 20, usedAt: 2 },
        ],
        100,
      ),
      [],
    );
  });

  it('超了就按最久没动过从旧到新删，删到落回预算内为止', () => {
    assert.deepEqual(
      selectEvictions(
        [
          { name: 'newest', bytes: 40, usedAt: 300 },
          { name: 'oldest', bytes: 30, usedAt: 100 },
          { name: 'middle', bytes: 50, usedAt: 200 },
        ],
        70,
      ),
      ['oldest', 'middle'],
    );
  });

  it('刚好等于预算不删；预算为 0 时全删', () => {
    const entries = [
      { name: 'a', bytes: 50, usedAt: 1 },
      { name: 'b', bytes: 50, usedAt: 2 },
    ];

    assert.deepEqual(selectEvictions(entries, 100), []);
    assert.deepEqual(selectEvictions(entries, 0), ['a', 'b']);
  });

  it('没有条目时给空数组', () => {
    assert.deepEqual(selectEvictions([], 100), []);
  });
});
