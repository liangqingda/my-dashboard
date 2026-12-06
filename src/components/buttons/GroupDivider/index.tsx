/**
 * 操作组之间的竖分隔线：标题栏、弹窗 header 这类一排图标按钮里，把两组动作隔开。
 *
 * 全站几何只此一份：12px 高（比 15px 的图标还短一截、远低于 22px 的按钮），
 * `align-self: center` 与整排按钮同轴居中，两侧各留 4px，免得这根短线读成一颗按钮。
 * 颜色取 `--app-line` 的弱描线，只作「这里换组了」的暗示，不与按钮抢视线。
 *
 * 压在图片 / 视频这类画面上的浮层 header 用 `isOnMedia`：切到玻璃浅边档，
 * 深墨绿在虚化画面上看不见，常规档再压透明度会比媒体边明显亮一截。
 */

import { cx } from '@/utils/cx';

import styles from './index.scss';

type GroupDividerProps = {
  /** 压在媒体画面上的浮层 header：线色换玻璃浅边档，不随主题反转 */
  isOnMedia?: boolean;
  className?: string;
};

const GroupDivider = ({ className, isOnMedia = false }: GroupDividerProps) => (
  <span
    aria-hidden="true"
    className={cx(styles.root, isOnMedia && styles.isOnMedia, className)}
  />
);

export default GroupDivider;
