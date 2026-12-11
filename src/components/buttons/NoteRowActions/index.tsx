/**
 * 笔记行尾的两颗操作：程序坞与复制。表格行与看板行共用这一份，外观与动作只在这里定义。
 *
 * 程序坞那颗按「这一篇在不在坞里」换去向：没收录是「加入程序坞」（`IconWindowMinimize`），
 * 已收录换成「从程序坞移除」（`IconWindowOff`）并取 `ok` 标记绿——与预览弹窗 header 同一套图标、
 * 文案与颜色口径。
 * 点击吞掉冒泡（整行 / 文件名本身就是打开预览的入口），并把按钮本体交给调用方当飞入起点。
 * 复制仍走 `CopyIconButton`，复制的是同一条相对路径。
 */

import { IconWindowMinimize, IconWindowOff } from '@tabler/icons-react';

import CopyIconButton from '@/components/buttons/CopyIconButton';
import FreeIconAction from '@/components/buttons/FreeIconAction';
import { cx } from '@/utils/cx';

import type { NoteRowActionsProps } from './types';

import styles from './index.scss';

const NoteRowActions = ({
  bare = false,
  className,
  docked,
  iconSize = 15,
  onToggleDock,
  relativePath,
}: NoteRowActionsProps) => (
  <div className={cx(styles.actions, bare && styles.bare, className)}>
    <FreeIconAction
      label={docked ? '从程序坞移除' : '加入程序坞'}
      onClick={(event) => {
        event.stopPropagation();
        onToggleDock(event.currentTarget);
      }}
      size="sm"
      tone={docked ? 'ok' : 'normal'}
    >
      {docked ? (
        <IconWindowOff size={iconSize} stroke={1.9} />
      ) : (
        <IconWindowMinimize size={iconSize} stroke={1.9} />
      )}
    </FreeIconAction>
    <CopyIconButton
      iconSize={iconSize}
      label="复制相对路径"
      text={relativePath}
    />
  </div>
);

export default NoteRowActions;
