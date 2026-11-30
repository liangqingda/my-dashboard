/**
 * 换块前把当前内容拍成静态快照：克隆 DOM，冻结画面里的视频帧，记下每层滚动位置。
 *
 * 为什么整块克隆而不是留一棵活的 React 子树：视频预览的 `videoRef` 是页面共用的，
 * 两棵子树同时挂着时，旧子树卸载会把外部 ref 写成 `null`，之后空格 / 截图全失效；
 * 克隆下来的只是死 DOM，不接 ref、不跑回调、不继续出声，播完即丢。
 *
 * 滚动位置要分两步：克隆还没挂进 DOM 时 `scrollTop` 写不进去（元素不可滚动），
 * 所以先记源节点每一层的值，挂进舞台后再按同一顺序回填。
 */

/* eslint-disable no-param-reassign -- 快照与回填要逐节点写滚动位置，参数就是那个待改写的框体 */

/** `HAVE_CURRENT_DATA`：至少要解出一帧画面才谈得上冻结 */
const READY_STATE_WITH_FRAME = 2;

/** 一张内容快照：可直接叠进舞台的克隆，与挂载后的滚动回填 */
export type PreviewContentSnapshot = {
  /** 克隆出来的框体：调用方负责插进舞台并在动画结束后移除 */
  node: HTMLElement;
  /** 挂在舞台上之后调用：把各层滚动位置还原成拍快照那一刻的样子 */
  restoreScroll: () => void;
};

/**
 * 按先序把整棵树摊平（自己在前，子树在后）。
 *
 * 源树与克隆树结构一致，摊平后同一序号就是同一层，回填滚动只按序号对齐即可。
 *
 * @param root 根节点
 */
const flatten = (root: HTMLElement): HTMLElement[] => [
  root,
  ...Array.from(root.children).flatMap((child) => flatten(child as HTMLElement)),
];

/**
 * 克隆里的视频必须先停住：克隆会复制 `src` 与自动播放标记，不处理的话它会自己再读一遍、
 * 甚至出声，旧块滑走那 240ms 里就成了两份声音。
 *
 * @param video 克隆里的视频元素
 */
const silenceVideo = (video: HTMLVideoElement): void => {
  video.pause();
  video.muted = true;
  video.autoplay = false;
  video.removeAttribute('autoplay');
  video.removeAttribute('src');
};

/**
 * 把克隆里的视频换成当前画面。
 *
 * 克隆出来的 `<video>` 不复制解码帧，滑走那一下会是一块黑；这里把此刻的画面画进一张
 * 同尺寸画布替换它，视觉上就是「旧画面滑出去」。画不出来（没解出帧、画布被跨域污染）
 * 就留着原视频元素（已静音停住），宁可黑一下，也不为一次 240ms 的动画抛错。
 *
 * @param sourceNode 源视频
 * @param cloneNode 克隆里的同名视频
 */
const freezeVideo = (sourceNode: HTMLElement, cloneNode: HTMLElement): void => {
  if (!(sourceNode instanceof HTMLVideoElement)) {
    return;
  }

  if (!(cloneNode instanceof HTMLVideoElement)) {
    return;
  }

  silenceVideo(cloneNode);

  if (
    sourceNode.readyState < READY_STATE_WITH_FRAME ||
    sourceNode.videoWidth === 0
  ) {
    return;
  }

  const canvas = document.createElement('canvas');

  canvas.width = sourceNode.videoWidth;
  canvas.height = sourceNode.videoHeight;
  canvas.className = cloneNode.className;
  canvas.setAttribute('style', cloneNode.getAttribute('style') ?? '');
  canvas.setAttribute('aria-hidden', 'true');

  const context = canvas.getContext('2d');

  if (context === null) {
    return;
  }

  try {
    context.drawImage(sourceNode, 0, 0, canvas.width, canvas.height);
  } catch {
    // 画面取不到（跨域污染）：留着已静音的视频元素，快照里那块按播放器底色呈现
    return;
  }

  cloneNode.replaceWith(canvas);
};

/**
 * 拍一张内容快照。
 *
 * @param source 当前内容框体（换块前仍在 DOM 里的那一个）
 * @returns 克隆框体与挂载后的滚动回填函数
 */
export const snapshotPreviewContent = (
  source: HTMLElement,
): PreviewContentSnapshot => {
  const sources = flatten(source);
  const scrolls: readonly [number, number][] = sources.map((node) => [
    node.scrollTop,
    node.scrollLeft,
  ]);
  const clone = source.cloneNode(true) as HTMLElement;

  // 冻结画面要按源 / 克隆同序号配对；替换只发生在叶子上的视频，不影响序号对齐
  flatten(clone).forEach((mirror, index) => {
    freezeVideo(sources[index], mirror);
  });

  // 克隆与真身同时在 DOM 里：把 id 摘掉，免得两套同名 id 抢 `getElementById` 与键盘焦点
  clone.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));
  clone.setAttribute('aria-hidden', 'true');
  clone.setAttribute('inert', '');
  clone.style.position = 'absolute';
  clone.style.top = '0';
  clone.style.right = '0';
  clone.style.bottom = '0';
  clone.style.left = '0';
  clone.style.zIndex = '0';
  clone.style.margin = '0';
  clone.style.maxWidth = 'none';
  clone.style.maxHeight = 'none';
  clone.style.pointerEvents = 'none';
  clone.style.transition = 'none';
  clone.style.animation = 'none';

  const restoreScroll = (): void => {
    // 视频已换成画布，重新摊平一次再对齐：序号仍然一一对应
    flatten(clone).forEach((target, index) => {
      const [top, left] = scrolls[index];

      target.scrollTop = top;
      target.scrollLeft = left;
    });
  };

  return { node: clone, restoreScroll };
};
/* eslint-enable no-param-reassign -- 文件结束，恢复默认规则 */
