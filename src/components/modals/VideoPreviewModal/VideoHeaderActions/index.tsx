/**
 * 视频预览 header 的业务操作组：编辑（重命名）与删除，两颗相邻、编辑在左边。
 * 整组交给外壳的自定义操作位，外壳把全屏 / 收坞 / X 排在它之后，所以这两颗自然落在
 * 「整屏全屏」左边；顺序锁在这一个文件里，弹窗与外壳都不各排一次。
 * 两颗都不可用时弹窗整组不传（这里不做空渲染，免得 header 多一段空组与孤分界）。
 */

import { IconPencil, IconTrash } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';

/** 与 header / 控制栏那排图标同一档 */
const ICON_SIZE = 15;
const ICON_STROKE = 1.8;

/** header 业务操作组的入参 */
export type VideoHeaderActionsProps = {
  /** 编辑（重命名）当前这条：只应打开页面的重命名弹窗；不传则没有这颗 */
  onRequestEdit?: (() => void) | null;
  /** 删除当前这条：只应打开二次确认层；不传则没有这颗 */
  onRequestDelete?: (() => void) | null;
};

const VideoHeaderActions = ({
  onRequestDelete,
  onRequestEdit,
}: VideoHeaderActionsProps) => (
  <>
    {onRequestEdit ? (
      <FreeIconAction
        label="重命名这个视频"
        onClick={onRequestEdit}
        tipDark
        tooltipLabel="重命名"
      >
        <IconPencil size={ICON_SIZE} stroke={ICON_STROKE} />
      </FreeIconAction>
    ) : null}
    {onRequestDelete ? (
      <FreeIconAction
        label="删除这个视频（Delete）"
        onClick={onRequestDelete}
        tipDark
        tone="danger"
      >
        <IconTrash size={ICON_SIZE} stroke={ICON_STROKE} />
      </FreeIconAction>
    ) : null}
  </>
);

export default VideoHeaderActions;
