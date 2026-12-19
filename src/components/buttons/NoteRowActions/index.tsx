/**
 * 笔记操作组：程序坞与复制。表格行、看板行与笔记网格的条目共用这一份，
 * 外观、图标、文案与冒泡口径只在这里定义。
 *
 * 程序坞那颗按「这一篇在不在坞里」换去向：没收录是「加入程序坞」（`IconWindowMinimize`），
 * 已收录换成「从程序坞移除」（`IconWindowOff`）并取 `ok` 标记绿——与预览弹窗 header 同一套图标、
 * 文案与颜色口径。
 * 两颗各自按「给不给」出现：网格里的条目有的只给复制（没有路径可收坞），有的两颗都给。
 * 点击吞掉冒泡（整行 / 文件名 / 整张瓦片本身就是打开入口），并把按钮本体交给调用方当飞入起点。
 * 压在瓦片操作条的深底片上时传 `tipDark`，两颗一起换浅图标。
 */

import { IconWindowMinimize, IconWindowOff } from '@tabler/icons-react';

import CopyIconButton from '@/components/buttons/CopyIconButton';
import FreeIconAction from '@/components/buttons/FreeIconAction';
import { cx } from '@/utils/cx';

import type { NoteRowActionsProps } from './types';

import styles from './index.scss';

/** 复制那颗的默认含义：笔记类的行尾 / 瓦片都是抄相对路径 */
const DEFAULT_COPY_LABEL = '复制相对路径';

const NoteRowActions = ({
  bare = false,
  className,
  copyLabel = DEFAULT_COPY_LABEL,
  docked = false,
  iconSize = 15,
  onToggleDock,
  relativePath,
  tipDark = false,
}: NoteRowActionsProps) => {
  /** 两颗都没给就不占位置：空壳会让外层竖线 / 间距变成孤零零的一段 */
  if (onToggleDock === undefined && relativePath === undefined) {
    return null;
  }

  return (
    <div className={cx(styles.actions, bare && styles.bare, className)}>
      {onToggleDock === undefined ? null : (
        <FreeIconAction
          label={docked ? '从程序坞移除' : '加入程序坞'}
          onClick={(event) => {
            event.stopPropagation();
            onToggleDock(event.currentTarget);
          }}
          size="sm"
          tipDark={tipDark}
          tone={docked ? 'ok' : 'normal'}
        >
          {docked ? (
            <IconWindowOff size={iconSize} stroke={1.9} />
          ) : (
            <IconWindowMinimize size={iconSize} stroke={1.9} />
          )}
        </FreeIconAction>
      )}
      {relativePath === undefined ? null : (
        <CopyIconButton
          iconSize={iconSize}
          label={copyLabel}
          text={relativePath}
          tipDark={tipDark}
        />
      )}
    </div>
  );
};

export default NoteRowActions;
