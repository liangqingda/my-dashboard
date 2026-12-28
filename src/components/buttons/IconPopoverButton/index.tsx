/**
 * 带就近弹层的图标按钮：点一下在图标下方弹出调用方给的一块面板。
 *
 * 只做三件事：把按钮摆到 `Popover.Target` 的锚点上、管弹层的开合与落点（位置 / 间距 / 内边距）、
 * 给一处「生效」高亮。
 * 按钮本体（形状 / 尺寸档 / 语气 / 不随文字收缩）全部来自 `FreeIconAction`，这里只传
 * `size` 与 `tone`，不再定义任何按钮样式（全局顶栏要更大一号时由调用方给数字）。
 *
 * 面板里放什么、什么时候收起都不归它——过滤、字号这类语义各自在调用方那一层。
 */

import { Popover, Tooltip } from '@mantine/core';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import { cx } from '@/utils/cx';

import type { IconPopoverButtonProps } from './types';

import styles from './index.scss';

/** 默认弹层宽度：一档范围 + 关键词这类内容正好排得开 */
const DROPDOWN_WIDTH = 272;

const IconPopoverButton = ({
  active = false,
  children,
  disabled = false,
  hint,
  icon,
  label,
  maxHeight,
  offset = 8,
  onChange,
  opened,
  position = 'bottom-end',
  shortcut,
  size = 'sm',
  tipDark = false,
  tone = 'normal',
  width = DROPDOWN_WIDTH,
  zIndex,
}: IconPopoverButtonProps) => {
  const stateText = hint ?? (active ? `${label}（已生效）` : label);
  const tooltip = shortcut ? `${stateText}（${shortcut}）` : stateText;

  return (
    <Popover
      arrowPosition="center"
      /*
       * 触发按钮是 header 常驻图标，不会脱离视口：组件库默认在「参考元素脱离裁剪容器」时把面板
       * 判成 detached 并 `display: none`，弹窗的 `overflow` 裁剪上下文会让它误判，这里关掉。
       */
      hideDetached={false}
      offset={offset}
      onChange={onChange}
      opened={opened}
      position={position}
      /*
       * 组件库 fade 的进入帧在弹窗宿主内 rAF 链路会卡（面板停在 opacity 0 不露），这里把过渡时长
       * 归零，走 Transition 的直接显隐分支，不跑进入/退出帧。
       */
      transitionProps={{ duration: 0, exitDuration: 0 }}
      width={width}
      withArrow
      withinPortal
      zIndex={zIndex}
    >
      {/* 提示要拼「已生效」和键位，所以按钮只出本体（`tooltip="none"`），tip 在这里挂 */}
      <Popover.Target>
        <Tooltip
          classNames={{
            tooltip: cx('app-tip', tipDark && styles.tipDark),
            arrow: styles.arrow,
          }}
          label={tooltip}
          withArrow
        >
          <FreeIconAction
            disabled={disabled}
            keepHover={opened}
            label={label}
            onClick={() => onChange(!opened)}
            size={size}
            tipDark={tipDark}
            tone={active ? 'accent' : tone}
            tooltip="none"
          >
            {icon}
          </FreeIconAction>
        </Tooltip>
      </Popover.Target>
      <Popover.Dropdown className={styles.dropdown} style={{ padding: 0 }}>
        {/* 内边距与滚动都落在内层：弹层根节点一旦挂 `overflow` 就会把箭头裁掉。
            框体自身零 padding：四周留白归内容壳（`FreePanelBody`）/ 分组块 / 条目 /
            收尾行各自的组件，壳不统一垫一圈 */}
        <div
          className={cx(
            styles.panel,
            maxHeight !== undefined && styles.scrollable,
          )}
          /* 百分比 / dvh 不是间距档：走 style 落 max-height，避免被 spacing 换算成 rem */
          style={{ maxHeight }}
        >
          {children}
        </div>
      </Popover.Dropdown>
    </Popover>
  );
};

export default IconPopoverButton;
