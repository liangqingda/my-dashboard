/**
 * 笔记操作组：置物架、复制与隔空投送。表格行、看板行与笔记网格的条目共用这一份，
 * 外观、图标、文案与冒泡口径只在这里定义。
 *
 * 置物架那颗按「这一篇在不在架里」换去向：没收录是「加入置物架」（`IconWindowMinimize`），
 * 已收录换成「从置物架移除」（`IconWindowOff`）并取 `ok` 标记绿——与预览弹窗 header 同一套图标、
 * 文案与颜色口径。
 * 隔空投送那颗按「这一篇是不是本地文件」出现：笔记页给仓库键 + 相对路径，由中间件解析成绝对路径；
 * 记录集这类没有文件可投的条目不传，不支持的宿主（非 macOS / 纯静态托管）由那颗按钮自己收掉。
 * 其余几颗各自按「给不给」出现：网格里的条目有的只给复制（没有路径可收架），有的全给。
 * 点击吞掉冒泡（整行 / 文件名 / 整张瓦片本身就是打开入口），并把按钮本体交给调用方当飞入起点。
 * 压在瓦片操作条的深底片上时传 `tipDark`，两颗一起换浅图标。
 */

import { IconWindowMinimize, IconWindowOff } from '@tabler/icons-react';

import AirDropButton from '@/components/buttons/AirDropButton';
import CopyIconButton from '@/components/buttons/CopyIconButton';
import FreeIconAction from '@/components/buttons/FreeIconAction';
import { canAirDrop } from '@/utils/app-mode';
import { cx } from '@/utils/cx';

import type { NoteRowActionsProps } from './types';

import styles from './index.scss';

/** 复制那颗的默认含义：笔记类的行尾 / 瓦片都是抄相对路径 */
const DEFAULT_COPY_LABEL = '复制相对路径';

const NoteRowActions = ({
  airdrop,
  bare = false,
  className,
  copyLabel = DEFAULT_COPY_LABEL,
  shelved = false,
  iconSize = 15,
  onToggleShelf,
  relativePath,
  tipDark = false,
}: NoteRowActionsProps) => {
  /**
   * 隔空投送只在支持的宿主上算数：不支持时这一颗整颗不画，
   * 不能留一个只剩空壳的操作条（外层竖线 / 间距会变成孤零零的一段）
   */
  const airDropAction =
    airdrop === undefined || !canAirDrop() ? null : (
      <AirDropButton
        iconSize={iconSize}
        label="隔空投送这篇文档"
        targets={[airdrop]}
        tipDark={tipDark}
      />
    );

  /** 一颗都没给就不占位置 */
  if (
    onToggleShelf === undefined &&
    relativePath === undefined &&
    airDropAction === null
  ) {
    return null;
  }

  return (
    <div className={cx(styles.actions, bare && styles.bare, className)}>
      {onToggleShelf === undefined ? null : (
        <FreeIconAction
          label={shelved ? '从置物架移除' : '加入置物架'}
          onClick={(event) => {
            event.stopPropagation();
            onToggleShelf(event.currentTarget);
          }}
          size="sm"
          tipDark={tipDark}
          tone={shelved ? 'ok' : 'normal'}
        >
          {shelved ? (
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
      {airDropAction}
    </div>
  );
};

export default NoteRowActions;
