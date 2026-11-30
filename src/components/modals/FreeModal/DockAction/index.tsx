/**
 * 弹窗 header 的收坞按钮：把窗口收进程序坞。
 *
 * 三档口径各有一句 tip（见 `utils.ts`）：
 * - 未收录、设置选了「只加入程序坞」：点一下只把条目收进去，弹窗留在原地 →「加入程序坞」；
 * - 未收录、设置选了「加入并关闭弹窗」：收进去的同时关掉这一窗 →「关闭并收起到程序坞」；
 * - 已收录：再点就是把这一窗收回图标 →「最小化到程序坞」，图标换成一条横线。
 */

import { IconMinus, IconWindowMinimize } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';

import type { DockActionProps } from './types';
import { dockActionTextOf } from './utils';

const DockAction = ({
  canRemove,
  collectOnly,
  disabled,
  iconSize,
  iconStroke,
  onClick,
  tipDark,
}: DockActionProps) => {
  const { label, tooltipLabel } = dockActionTextOf({ canRemove, collectOnly });

  return (
    <FreeIconAction
      disabled={disabled}
      label={label}
      onClick={onClick}
      tipDark={tipDark}
      tooltipLabel={tooltipLabel}
    >
      {canRemove ? (
        <IconMinus size={iconSize} stroke={iconStroke} />
      ) : (
        <IconWindowMinimize size={iconSize} stroke={iconStroke} />
      )}
    </FreeIconAction>
  );
};

export default DockAction;
