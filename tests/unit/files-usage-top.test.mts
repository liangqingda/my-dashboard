import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  parseDuRow,
  parseProcessRssRow,
} from '../../scripts/vite/files-usage-top.ts';

describe('files-usage-top 的纯函数', () => {
  it('ps 一行解析成 PID / 进程名 / RSS 页数：认不出、PID 非法都丢弃', () => {
    assert.deepEqual(
      parseProcessRssRow('  1234 /Applications/IINA.app/Contents/MacOS/iina 48213'),
      { name: '/Applications/IINA.app/Contents/MacOS/iina', pid: 1234, rssPages: 48213 },
    );
    assert.equal(parseProcessRssRow('garbage line'), null);
    assert.equal(parseProcessRssRow('  1 /launchd 120'), null);
    assert.equal(parseProcessRssRow('  999 app notanumber'), null);
  });

  it('du -sk 一行解析成字节与路径：块按 1024 字节换算，认不出返回 null', () => {
    assert.deepEqual(parseDuRow('123456\t/Users/lqd/Downloads'), {
      bytes: 123456 * 1024,
      path: '/Users/lqd/Downloads',
    });
    assert.deepEqual(parseDuRow('   8192  /Volumes/My Passport/电影'), {
      bytes: 8192 * 1024,
      path: '/Volumes/My Passport/电影',
    });
    assert.equal(parseDuRow('garbage'), null);
  });
});
