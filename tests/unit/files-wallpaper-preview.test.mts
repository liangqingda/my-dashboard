import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

/**
 * 墙纸预览的两个纯函数：循环节奏与缓存键。
 * 真正的转码要起原生助手、读系统里的多帧 HEIC，属于本机集成，不在这里跑。
 */
describe('墙纸预览的纯函数', () => {
  it('每帧时长按帧数摊平一轮循环', async () => {
    const { previewFrameDelay } = await import(
      '../../scripts/vite/files-wallpaper-preview.ts'
    );

    assert.equal(previewFrameDelay(2), 4);
    assert.equal(previewFrameDelay(8), 1);
    assert.equal(previewFrameDelay(4), 2);
  });

  it('帧数离谱时仍给出可用时长（不出现 0 / Infinity）', async () => {
    const { previewFrameDelay } = await import(
      '../../scripts/vite/files-wallpaper-preview.ts'
    );

    assert.equal(previewFrameDelay(1), 8);
    assert.equal(previewFrameDelay(0), 8);
    assert.equal(previewFrameDelay(64), 1);
  });

  it('缓存键只看源图路径、体积、修改时间', async () => {
    const { previewCacheKey } = await import(
      '../../scripts/vite/files-wallpaper-preview.ts'
    );

    const base = previewCacheKey('/tmp/a.heic', 100, 1_700_000_000_000);

    assert.equal(base, previewCacheKey('/tmp/a.heic', 100, 1_700_000_000_000));
    assert.notEqual(base, previewCacheKey('/tmp/a.heic', 101, 1_700_000_000_000));
    assert.notEqual(base, previewCacheKey('/tmp/a.heic', 100, 1_700_000_000_500));
    assert.notEqual(base, previewCacheKey('/tmp/b.heic', 100, 1_700_000_000_000));
  });
});
