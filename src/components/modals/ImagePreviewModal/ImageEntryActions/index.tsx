/**
 * 图片预览 header 的条目动作组：编辑（重命名）+ 删除，两颗相邻、编辑在左。
 * 它是自定义操作里的第二簇，左右各有一条组间竖线（由弹窗用外壳的 `HeaderDivider` 画），
 * 免得跟左边的裁剪 / 设置、右边的背景两颗读成一排按钮。
 * 两颗都不传时这一簇整体由弹窗跳过（这里不做空渲染）。
 */

import { IconPencil, IconTrash } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';

/** 与 header 那排图标同一档 */
const ICON_SIZE = 15;
const ICON_STROKE = 1.8;

/** 条目动作组入参 */
export type ImageEntryActionsProps = {
  /** 编辑（重命名）这一张：只打开页面的重命名弹窗；不传则没有这颗 */
  onRequestEdit?: (() => void) | null;
  /** 删除这一张：只打开二次确认层；不传则没有这颗 */
  onRequestDelete?: (() => void) | null;
  /** tip 固定深底浅字 */
  tipDark?: boolean;
};

const ImageEntryActions = ({
  onRequestDelete,
  onRequestEdit,
  tipDark = false,
}: ImageEntryActionsProps) => (
  <>
    {onRequestEdit ? (
      <FreeIconAction
        label="重命名这张图片"
        onClick={onRequestEdit}
        tipDark={tipDark}
        tooltipLabel="重命名"
      >
        <IconPencil size={ICON_SIZE} stroke={ICON_STROKE} />
      </FreeIconAction>
    ) : null}
    {onRequestDelete ? (
      <FreeIconAction
        label="删除这张图片（Delete）"
        onClick={onRequestDelete}
        tipDark={tipDark}
        tone="danger"
      >
        <IconTrash size={ICON_SIZE} stroke={ICON_STROKE} />
      </FreeIconAction>
    ) : null}
  </>
);

export default ImageEntryActions;
