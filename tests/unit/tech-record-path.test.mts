import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isTechRecordPath } from '../../server/tech-notes/record-path.ts';

describe('方案库正文路径', () => {
  it('允许分类下的单篇和多层子目录', () => {
    assert.ok(isTechRecordPath('solutions/database/slow-query.md'));
    assert.ok(isTechRecordPath('interviews/backend/queue.md'));
    assert.ok(isTechRecordPath('frontier/typescript/runtime.md'));
    assert.ok(isTechRecordPath('solutions/backend/transactions/savepoint.md'));
  });

  it('拒绝非方案库路径和非正文文件', () => {
    for (const path of [
      'notes/database/slow-query.md',
      'study/database/目录.md',
      'solutions-old/database/slow-query.md',
      '/solutions/database/slow-query.md',
      'solutions/../study/database/目录.md',
      'solutions/categories.json',
      'frontier/runtime.md',
      'interviews/question.md',
      'solutions//query.md',
    ]) {
      assert.equal(isTechRecordPath(path), false, path);
    }
  });
});
