/**
 * 预览弹窗 header 里那颗隔空投送：投的永远是「当前这一条」，标签直接写它的文件名。
 *
 * 三个预览弹窗（图片 / 视频 / Markdown）都长这样——图标跟 header 那一档（15）、标签带名字、
 * 投的是一份。颜色档跟随弹窗：图片 / 视频压在媒体画面上传 `tipDark`，Markdown 浅色阅读窗不传。
 * 口径收在这一个文件里，弹窗只管「这一条有没有本地文件」：
 * 有不给 `target` 就不画（草稿、记录集、没有对应文件的正文）。
 * 能不能投（macOS + 本机接口）仍归 `AirDropButton` 自己判，这里不重复。
 */

import AirDropButton from '@/components/buttons/AirDropButton';
import type { AirdropTarget } from '@/contracts/files';
import { airdropDisplayName } from '@/utils/airdrop';

/** 与外壳固定操作（全屏 / 收起到程序坞）那一档同尺寸 */
const HEADER_ICON_SIZE = 15;

/** 预览 header 里那颗隔空投送的入参 */
export type PreviewAirDropProps = {
  /** 当前这一条对应的本地文件：文件页给绝对路径，笔记页给仓库键 + 相对路径 */
  target: AirdropTarget;
  /** 与外壳 `tipDark` 同口径：压在媒体画面上的浮层 header 才传，浅色阅读窗不传 */
  tipDark?: boolean;
};

const PreviewAirDrop = ({ target, tipDark = false }: PreviewAirDropProps) => (
  <AirDropButton
    iconSize={HEADER_ICON_SIZE}
    label={`隔空投送 ${airdropDisplayName(target)}`}
    targets={[target]}
    tipDark={tipDark}
  />
);

export default PreviewAirDrop;
