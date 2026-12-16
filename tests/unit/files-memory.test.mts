import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  parseSwapUsage,
  parseVmStatAvailableBytes,
  parseVmStatCompressedBytes,
  parseVmStatPageSize,
  readMemorySpace,
} from '../../scripts/server/files/files-memory.ts';

const VM_STAT_SAMPLE = [
  'Mach Virtual Memory Statistics: (page size of 16384 bytes)',
  'Pages free:                                     7790.',
  'Pages active:                                 135162.',
  'Pages inactive:                               134605.',
  'Pages speculative:                               478.',
  'Pages throttled:                                   0.',
  'Pages wired down:                              79063.',
  'Pages purgeable:                                3563.',
  'Pages stored in compressor:                   265595.',
  'Pages occupied by compressor:                 134323.',
].join('\n');

describe('files-memory', () => {
  it('解析 vm_stat 页大小：Apple Silicon 16384、Intel 4096；认不出返回 null', () => {
    assert.equal(parseVmStatPageSize(VM_STAT_SAMPLE), 16384);
    assert.equal(
      parseVmStatPageSize('Mach Virtual Memory Statistics: (page size of 4096 bytes)'),
      4096,
    );
    assert.equal(parseVmStatPageSize('garbage'), null);
  });

  it('可用量 = free + inactive + speculative × 页大小，不重复累加 purgeable', () => {
    assert.equal(
      parseVmStatAvailableBytes(VM_STAT_SAMPLE),
      (7790 + 134605 + 478) * 16384,
    );
    assert.equal(parseVmStatAvailableBytes('garbage'), null);
    assert.equal(
      parseVmStatAvailableBytes('Mach Virtual Memory Statistics: (page size of 4096 bytes)'),
      null,
    );
  });

  it('压缩页占用 = occupied by compressor × 页大小，不拿 stored 当占用', () => {
    assert.equal(parseVmStatCompressedBytes(VM_STAT_SAMPLE), 134323 * 16384);
    assert.equal(parseVmStatCompressedBytes('garbage'), null);
    assert.equal(
      parseVmStatCompressedBytes(
        'Mach Virtual Memory Statistics: (page size of 4096 bytes)',
      ),
      null,
    );
  });

  it('解析交换：M / G 两种单位都换算成字节，已用不超过总量', () => {
    const mebibyte = 1024 ** 2;
    const usage = parseSwapUsage(
      'total = 4096.00M  used = 3020.75M  free = 1075.25M  (encrypted)',
    );

    assert.deepEqual(usage, {
      totalBytes: 4096 * mebibyte,
      usedBytes: 3020.75 * mebibyte,
    });
    assert.deepEqual(
      parseSwapUsage('total = 4.00G  used = 9.00G  free = 1.00G  (encrypted)'),
      { totalBytes: 4 * 1024 ** 3, usedBytes: 4 * 1024 ** 3 },
    );
    assert.equal(parseSwapUsage('total = 0.00M  used = 0.00M'), null);
    assert.equal(parseSwapUsage('garbage'), null);
  });

  it('读本机内存：总量大于 0，可用量落在 0 与总量之间，交换 / 压缩页可缺', async () => {
    const memory = await readMemorySpace();

    assert.ok(memory);
    assert.ok(memory.totalBytes > 0);
    assert.ok(memory.freeBytes >= 0);
    assert.ok(memory.freeBytes <= memory.totalBytes);
    assert.ok(
      memory.compressedBytes === null || memory.compressedBytes > 0,
    );
    assert.ok(
      memory.swapTotalBytes === null ||
        (memory.swapTotalBytes > 0 &&
          memory.swapUsedBytes !== null &&
          memory.swapUsedBytes <= memory.swapTotalBytes),
    );
  });
});
