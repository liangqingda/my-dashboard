/**
 * header 里的组间竖线（`FreeModal` 自己画在「自定义操作 / 固定操作」之间的那条）：
 * 同一份几何、同一份颜色变量，给业务在自定义操作里再分小组时用。
 *
 * 什么时候用：一屏 header 上要排**三组以上**动作、且每组都要被线围住时（外壳默认只给
 * 「第一组 / 第二组 / 固定操作」两道线，第三组就落在第二组里）。业务只负责给分组内容、
 * 在组之间放一颗这个；不许另写竖线的高度 / 间距，也不许自己拼 `.divider` 的类名。
 */

import styles from '../index.scss';

const HeaderDivider = () => (
  <span aria-hidden="true" className={styles.divider} />
);

export default HeaderDivider;
