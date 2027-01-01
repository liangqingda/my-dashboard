import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { shelfNestedModalOf } from '../../src/shelf/utils/shelf-nested-modal.ts';

/** 只要 `id` / `nestedIn`，动作与归口与这条判据无关 */
const modalOf = (id: string, nestedIn?: string) =>
  ({
    id,
    nestedIn,
    origin: 'page',
    minimize: () => undefined,
    dismiss: () => undefined,
  }) as const;

/**
 * 点宿主窗的图标时该先收掉的二层弹窗：只认弹窗栈的栈顶，
 * 且栈顶必须明说开在这扇窗里（`nestedIn` 等于宿主窗的登记 id）。
 */
describe('shelfNestedModalOf', () => {
  it('栈顶是开在这扇窗里的二层弹窗：收它', () => {
    const nested = modalOf('section', 'note');
    const stack = [modalOf('note'), { ...nested }];

    assert.equal(shelfNestedModalOf(stack, 'note'), stack[1]);
  });

  it('栈顶是宿主窗自己：没有要先收的二层弹窗', () => {
    assert.equal(shelfNestedModalOf([modalOf('note')], 'note'), undefined);
  });

  it('二层弹窗开在别的窗里：不收', () => {
    assert.equal(
      shelfNestedModalOf([modalOf('note'), modalOf('section', 'other')], 'note'),
      undefined,
    );
  });

  it('二层弹窗被别的弹窗压住：点图标不隔空关它', () => {
    assert.equal(
      shelfNestedModalOf(
        [modalOf('note'), modalOf('section', 'note'), modalOf('confirm')],
        'note',
      ),
      undefined,
    );
  });

  it('空栈没有可收的一层', () => {
    assert.equal(shelfNestedModalOf([], 'note'), undefined);
  });
});
