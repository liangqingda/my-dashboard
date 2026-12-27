/**
 * 刷新遮罩：刷新按钮按下期间盖住整扇弹窗（header 一起），旧正文留在下面。
 *
 * 与「正文还没到」的加载态分开：那一层只盖目录列 + 正文区、正文不渲染；
 * 刷新时正文已经在屏上，撤掉再铺回来会闪一屏，所以这里按整扇弹窗铺满、中间一枚转圈，
 * 正文原样压在下面。遮罩材料仍归 `LoadingMask`，这一层只管定位与层级。
 */

import LoadingMask from '@/components/feedback/LoadingMask';

import styles from './index.scss';

/** 入参 */
type RefreshMaskProps = {
  /** 是否正在刷新；为假时不渲染，不留一层透明壳 */
  visible: boolean;
};

const RefreshMask = ({ visible }: RefreshMaskProps) =>
  visible ? (
    <div className={styles.mask}>
      <LoadingMask />
    </div>
  ) : null;

export default RefreshMask;
