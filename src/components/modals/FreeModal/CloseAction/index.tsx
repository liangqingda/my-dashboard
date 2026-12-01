/** 弹窗 header 行尾的 X：所有弹窗统一放最右，固定就是关闭这一窗（移除走左边的横线按钮）。 */

import { IconX } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';

type CloseActionProps = {
  iconSize: number;
  iconStroke: number;
  label: string;
  onClick: () => void;
  tipDark?: boolean;
  /** 覆盖默认的「（Esc）」提示：Esc 与这一下不同口径时（如坞窗会收回程序坞）传纯文案 */
  tooltipLabel?: string;
};

const CloseAction = ({
  iconSize,
  iconStroke,
  label,
  onClick,
  tipDark,
  tooltipLabel,
}: CloseActionProps) => (
  <FreeIconAction
    label={label}
    onClick={onClick}
    tipDark={tipDark}
    tooltipLabel={tooltipLabel ?? `${label}（Esc）`}
  >
    <IconX size={iconSize} stroke={iconStroke} />
  </FreeIconAction>
);

export default CloseAction;
