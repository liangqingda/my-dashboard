/**
 * 续播点的判定：拿「上次记下的时间 + 那次时长」与「这次解出的时长」对一下，
 * 决定这一回要不要跳过去。只做判断，写回 `currentTime` 归播放器。
 */

import {
  RESUME_DURATION_TOLERANCE,
  RESUME_MIN_SECONDS,
  RESUME_TAIL_SECONDS,
} from '../constants';
import type { FreeVideoResume } from '../types';

/**
 * 算出应该跳到的秒数；不该续播时返回 `null`，按正常从头播。
 *
 * 三种情况都放弃续播：
 * 1. 时长没解出来或不是有限值（流式 / 损坏的文件无法核对是不是同一片）；
 * 2. 与上次的时长对不上：同一路径换了另一个文件，旧进度不能套上去；
 * 3. 进度落在片头几秒或结尾几秒内：那不是「看到一半」，从头播更合理。
 */
export const resumeTargetTime = (
  resume: FreeVideoResume | undefined,
  duration: number,
): number | null => {
  if (resume === undefined || !Number.isFinite(duration) || duration <= 0) {
    return null;
  }

  if (Math.abs(duration - resume.duration) > RESUME_DURATION_TOLERANCE) {
    return null;
  }

  if (resume.time < RESUME_MIN_SECONDS) {
    return null;
  }

  if (resume.time > duration - RESUME_TAIL_SECONDS) {
    return null;
  }

  return resume.time;
};
