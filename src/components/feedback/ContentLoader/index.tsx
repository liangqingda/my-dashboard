import { Loader } from '@mantine/core';

import { cx } from '@/utils/cx';

import type { ContentLoaderProps } from './types';

import styles from './index.scss';

/**
 * 内容区等待：撑满父级、居中一枚 `Loader`。
 *
 * 只给「整块只有一个实体、没有条目形态可铺骨架」的首屏用：数据库连接、服务清单
 * 首次读取这类。条目形态能预知的一律铺骨架，已在取数的旧内容一律盖 `LoadingMask`
 * （判据见 `docs/loading-states.md`）；不再用「正在读取…」这类文字占位。
 */
const ContentLoader = ({
  className,
  label = '正在加载',
}: ContentLoaderProps) => (
  <div
    aria-busy="true"
    aria-label={label}
    className={cx(styles.loading, className)}
    role="status"
  >
    <Loader size="sm" />
  </div>
);

export default ContentLoader;
