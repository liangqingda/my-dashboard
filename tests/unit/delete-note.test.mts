import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  NOTE_DELETE_CHOICES,
  NOTE_DELETE_WITHOUT_RECORD,
  createNoteRemove,
  describeNoteDelete,
  toNoteDeleteMode,
} from '../../src/pages/EnglishReviewNotes/utils/delete-note.ts';

/**
 * 删除确认层的两种形态。
 *
 * 笔记与记录不一定成对存在：`notes/english-output-practice/` 的过程记录只有原文，
 * 这时确认层不该出现一个勾了也没作用的 Record 勾选项，说明也不能再说
 * 「学习状态保留、笔记会重新生成」——那两句只对带记录的笔记成立。
 */

describe('toNoteDeleteMode', () => {
  it('两个都勾是两边都删，只勾一个是只删那一个，都没勾就没有范围', () => {
    assert.equal(toNoteDeleteMode(['markdown', 'record']), 'both');
    assert.equal(toNoteDeleteMode(['markdown']), 'markdown');
    assert.equal(toNoteDeleteMode(['record']), 'record');
    assert.equal(toNoteDeleteMode([]), null);
  });
});

describe('describeNoteDelete', () => {
  it('只删原文那句说的是「学习状态保留、笔记会重新生成」', () => {
    assert.match(describeNoteDelete(['markdown']), /笔记会在后续复习中重新生成/);
  });
});

describe('createNoteRemove', () => {
  it('有记录：给两个勾选项，说明按勾中的组合现算', () => {
    const remove = createNoteRemove(async () => {}, true);

    assert.deepEqual(remove.choices, NOTE_DELETE_CHOICES);
    assert.equal(
      typeof remove.description === 'function' ? remove.description(['record']) : '',
      describeNoteDelete(['record']),
    );
  });

  it('有记录：勾中的 key 翻成删除范围', async () => {
    const modes: string[] = [];
    const remove = createNoteRemove(async (mode) => {
      modes.push(mode);
    }, true);

    await remove.confirm(['markdown']);
    await remove.confirm(['markdown', 'record']);
    await remove.confirm([]);

    assert.deepEqual(modes, ['markdown', 'both']);
  });

  it('没有记录：不给勾选项，说明换成只删原文那句', () => {
    const remove = createNoteRemove(async () => {}, false);

    assert.equal(remove.choices, undefined);
    assert.equal(remove.description, NOTE_DELETE_WITHOUT_RECORD);
  });

  it('没有记录：确认后直接按 markdown 删，不依赖勾选', async () => {
    const modes: string[] = [];
    const remove = createNoteRemove(async (mode) => {
      modes.push(mode);
    }, false);

    await remove.confirm([]);

    assert.deepEqual(modes, ['markdown']);
  });
});
