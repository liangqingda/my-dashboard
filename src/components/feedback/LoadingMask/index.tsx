import { LoadingOverlay } from '@mantine/core';

import type { LoadingMaskProps } from './types';

import styles from './index.scss';

/**
 * 加载遮罩：已有内容再取数时盖在内容区上——毛玻璃底压住旧内容（还看得出轮廓），
 * 中间一枚转圈。表格、网格、整块列表的「再次取数」都走这一份，外观与层级只在这里定。
 *
 * 首屏没有旧内容可压时不用它：那种情况铺骨架（表格 `FreeTable.SkeletonRows`、
 * 列表 / 网格就地 `Skeleton`），判据见 `docs/loading-states.md`。
 * 父容器要能定位（`position: relative`），遮罩按 inset 铺满它。
 */
const LoadingMask = ({ visible = true }: LoadingMaskProps) => (
  <LoadingOverlay
    aria-label="正在加载"
    loaderProps={{ size: 'sm', type: 'oval' }}
    /* 底色与虚化都在 `.glass` 里；组件库那层纯色底清掉，只留自己的类名 */
    overlayProps={{ backgroundOpacity: 0, blur: 0, className: styles.glass }}
    role="status"
    visible={visible}
    zIndex={2}
  />
);

export default LoadingMask;
