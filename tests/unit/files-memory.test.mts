import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  parseVmStatAvailableBytes,
  parseVmStatPageSize,
  readMemorySpace,
} from '../../scripts/vite/files-memory.ts';

const VM_STAT_SAMPLE = [
  'Mach Virtual Memory Statistics: (page size of 16384 bytes)',
  'Pages free:                                     7790.',
  'Pages active:                                 135162.',
  'Pages inactive:                               134605.',
  'Pages speculative:                               478.',
  'Pages throttled:                                   0.',
  'Pages wired down:                              79063.',
  'Pages purgeable:                                3563.',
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

  it('读本机内存：总量大于 0，可用量落在 0 与总量之间', async () => {
    const memory = await readMemorySpace();

    assert.ok(memory);
    assert.ok(memory.totalBytes > 0);
    assert.ok(memory.freeBytes >= 0);
    assert.ok(memory.freeBytes <= memory.totalBytes);
  });
});
