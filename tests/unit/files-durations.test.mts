import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { probeVideoDurations } from '../../server/files/files-durations.ts';

describe('视频时长的入参收口', () => {
  it('相对路径、非视频、不存在的文件一律记 null，不抛错', async () => {
    const durations = await probeVideoDurations([
      'relative/clip.mp4',
      '/etc/hosts',
      '/tmp/my-dashboard-no-such-video.mp4',
      '',
    ]);

    assert.deepEqual(durations, {
      'relative/clip.mp4': null,
      '/etc/hosts': null,
      '/tmp/my-dashboard-no-such-video.mp4': null,
      '': null,
    });
  });

  it('重复路径只查一次，回执按入参路径给', async () => {
    const durations = await probeVideoDurations([
      '/tmp/my-dashboard-no-such-video.mp4',
      '/tmp/my-dashboard-no-such-video.mp4',
    ]);

    assert.deepEqual(durations, { '/tmp/my-dashboard-no-such-video.mp4': null });
  });
});
