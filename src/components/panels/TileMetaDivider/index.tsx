/**
 * 瓦片末行两段信息之间的短竖线：`1px × 10px`、取当前文字色 35% 不透明度。
 *
 * 体积 / 时长、更新时间 / 状态文字这类同一行的相邻信息用它隔开。
 * 与图标按钮之间的 `GroupDivider`（16px）不是一回事，别互相替代。
 */

import styles from './index.scss';

const TileMetaDivider = () => (
  <span aria-hidden="true" className={styles.divider} />
);

export default TileMetaDivider;
