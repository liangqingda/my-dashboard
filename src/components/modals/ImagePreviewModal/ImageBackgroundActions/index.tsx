/**
 * 图片预览 header 的背景操作组：设为桌面墙纸 + 设为网站背景，两颗紧挨、墙纸在左。
 * 它是自定义操作里的第三簇，左侧那条组间竖线由弹窗用外壳的 `HeaderDivider` 画，
 * 于是「编辑 / 删除」那一簇左右各有线，背景两颗不会被读成它的尾巴。
 * 两颗都不传时这一簇整体由弹窗跳过（这里不做空渲染）。
 */

import { IconBackground, IconWallpaper } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';

/** 与 header 那排图标同一档 */
const ICON_SIZE = 15;
const ICON_STROKE = 1.8;

/** header 背景操作组的入参 */
export type ImageBackgroundActionsProps = {
  /** 设为桌面墙纸：这一组的左边一颗；不传则没有它 */
  onRequestWallpaper?: (() => void) | null;
  /** 设为网站背景：紧挨桌面墙纸右边；不传则没有它 */
  onRequestSiteBackground?: (() => void) | null;
  /** tip 固定深底浅字 */
  tipDark?: boolean;
};

const ImageBackgroundActions = ({
  onRequestSiteBackground,
  onRequestWallpaper,
  tipDark = false,
}: ImageBackgroundActionsProps) => (
  <>
    {onRequestWallpaper ? (
      <FreeIconAction
        label="设为桌面墙纸"
        onClick={onRequestWallpaper}
        tipDark={tipDark}
      >
        <IconWallpaper size={ICON_SIZE} stroke={ICON_STROKE} />
      </FreeIconAction>
    ) : null}
    {onRequestSiteBackground ? (
      <FreeIconAction
        label="设为网站背景"
        onClick={onRequestSiteBackground}
        tipDark={tipDark}
      >
        <IconBackground size={ICON_SIZE} stroke={ICON_STROKE} />
      </FreeIconAction>
    ) : null}
  </>
);

export default ImageBackgroundActions;
