/**
 * 弹窗 header 的收坞 / 移除按钮：把窗里正在显示的内容收进程序坞，或把它从坞里摘掉。
 *
 * 两档口径各有一句 tip（见 `utils.ts`），判据是**当前显示的内容在不在坞里**，与窗挂在哪颗图标无关：
 * - 未收录：点一下只把条目收进去，弹窗留在原地继续用 →「加入程序坞」；
 * - 已收录：点一下只把这颗图标摘掉，窗留在原地继续用 →「从程序坞移除」，图标换成 `IconWindowOff`，
 *   并取 `ok` 标记绿，与列表行尾那颗同口径。
 */

import { IconWindowMinimize, IconWindowOff } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';

import type { DockActionProps } from './types';
import { dockActionTextOf } from './utils';

const DockAction = ({
  collected,
  disabled,
  iconSize,
  iconStroke,
  onClick,
  tipDark,
}: DockActionProps) => {
  const { label, tooltipLabel } = dockActionTextOf({ collected });

  return (
    <FreeIconAction
      disabled={disabled}
      label={label}
      onClick={onClick}
      tipDark={tipDark}
      tone={collected ? 'ok' : 'normal'}
      tooltipLabel={tooltipLabel}
    >
      {collected ? (
        <IconWindowOff size={iconSize} stroke={iconStroke} />
      ) : (
        <IconWindowMinimize size={iconSize} stroke={iconStroke} />
      )}
    </FreeIconAction>
  );
};

export default DockAction;
