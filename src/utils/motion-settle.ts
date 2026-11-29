/** 动画放行的余量：超过「时长 + 这点」还没结束，就按已结束处理 */
const MOTION_SETTLE_GRACE = 80;

/**
 * 等一段 Web Animation 收场，但绝不无限等。
 *
 * `animation.finished` 只在动画真的走完才 settle：窗口失焦、页面在后台时浏览器会冻结
 * rAF 与 Web Animation（`playState` 一直 `running`、`currentTime` 停在 0），这个 Promise
 * 就永远不回来。而开合 / 收坞的动画都带 `fill: 'both'`，终态或起手几何会一直压在内联样式上
 * ——收坞停在 0.05 倍的「一条缝」、滑入停在屏外、开窗停在 0.06 倍、旧窗克隆留在屏幕上，
 * 收尾清理又都挂在 `finished` 后面，于是一起不执行。到点无条件放行，由调用方收尾。
 *
 * @param keepTerminal 终态要留住时传 `true`（收坞 / 淡出：动画取消会让框体在藏起前弹回原样）
 */
export const settleAnimation = async (
  animation: Animation,
  duration: number,
  keepTerminal = false,
): Promise<void> => {
  await Promise.race([
    animation.finished.catch(() => undefined),
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, duration + MOTION_SETTLE_GRACE);
    }),
  ]);

  if (!keepTerminal) {
    animation.cancel();
  }
};
