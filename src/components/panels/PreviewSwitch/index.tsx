/**
 * 预览换块舞台：上一块 / 下一块切过去时，按「程序坞换窗」那套左右滑动换内容。
 *
 * 全站只有这一份实现：图片、视频、Markdown、区块与记录详情都把它套在会变的那一块外面，
 * 程序坞窗口里的同名预览自动跟着走；系统设置的「切换动效」改一处，全站预览一起生效。
 *
 * 这里只决定「播不播」：读系统设置、算减少动效；真正的快照与两层叠放交给 `Stage`
 * ——类组件的 `getSnapshotBeforeUpdate` 才拿得到提交前的旧内容。
 */

import { useSettings } from '@/settings/hooks/useSettings';
import { prefersReducedMotion } from '@/utils/motion-geometry';

import PreviewSwitchStage from './Stage';
import type { PreviewSwitchProps } from './types';

const PreviewSwitch = ({
  children,
  className,
  count,
  direction,
  enabled = true,
  index = 0,
  onSwitchingChange,
  switchKey,
}: PreviewSwitchProps) => {
  const { settings } = useSettings();
  const motion =
    enabled && settings.switchMotion === 'slide' && !prefersReducedMotion();

  return (
    <PreviewSwitchStage
      className={className}
      count={count}
      direction={direction}
      enabled={enabled}
      index={index}
      motion={motion}
      onSwitchingChange={onSwitchingChange}
      switchKey={switchKey}
    >
      {children}
    </PreviewSwitchStage>
  );
};

export default PreviewSwitch;
