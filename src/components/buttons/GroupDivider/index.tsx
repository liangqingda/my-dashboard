/**
 * 操作组之间的竖分隔线：标题栏、弹窗 header 这类一排图标按钮里，把两组动作隔开。
 *
 * 全站几何与颜色由公共样式维护。线条两端渐隐，中心保持可辨认的细线。
 * 媒体画面上的浮层传 isOnMedia，使用浅色线以适应变化的背景。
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
