/**
 * 截图 → 程序坞：先把刚截下的那一帧摆成一张居中的毛玻璃卡片，停一下，再整块飞进
 * 程序坞新条目摆出的虚位。
 *
 * 截图没有「源头方块」可克隆（画面一直在动），所以起点由这里自己造：玻璃卡片里放
 * 这张截图。卡片亮完把同一块 DOM 交给程序坞的飞入动画（`flyWindowToDock`），落定后
 * 由图标接管，卡片与飞行克隆一起销毁。
 *
 * 程序坞拒收（整坞 / 该类别已满）时不飞：卡片原地淡出，提示由 `collect` 自己发。
 * `prefers-reduced-motion` 时不摆卡片，直接收条目。
 */

import { MOTION_EASING } from '@/utils/motion-easing';
import { prefersReducedMotion } from '@/utils/motion-geometry';
import { settleAnimation } from '@/utils/motion-settle';

import { DOCK_FLY_DURATION, DOCK_FLY_Z_INDEX } from '../constants';

import { flyWindowToDock } from './dock-fly';

/** 卡片进场：整块玻璃在动，走「面板 / 毛玻璃」那一档 */
const CARD_ENTER_DURATION = 240;
/** 卡片停留：让人看清截的是哪一帧，再把同一块交给飞入 */
const CARD_HOLD_DURATION = 420;
/** 程序坞拒收时淡出：退场比进场快 */
const CARD_EXIT_DURATION = 140;
/** 玻璃层留白（px）：这一圈才是「毛玻璃」看得见的部分 */
const CARD_PADDING = 10;
/** 卡片可按图片比例铺到的上限 */
const CARD_MAX_WIDTH = 560;
const CARD_MAX_HEIGHT = 420;
/** 视口占比上限：不把背后的画面整块盖住 */
const CARD_VIEWPORT_WIDTH = 0.52;
const CARD_VIEWPORT_HEIGHT = 0.46;
/** 解不出图片尺寸时的兜底比例 */
const FALLBACK_ASPECT = 16 / 9;
/** 飞行超时的兜底：页面在后台时 WAAPI 会冻结，不能让卡片永远留在 DOM 里 */
const FLIGHT_TIMEOUT = DOCK_FLY_DURATION + 200;

/** 收进程序坞的入参 */
type CaptureDockOptions = {
  /** 刚截下的那一帧（PNG data URL） */
  dataUrl: string;
  /** 这一条在程序坞里的 id：飞入动画按它找虚位 */
  entryId: string;
  /** 把条目收进程序坞；返回是否真的收进去，拒收时卡片不飞 */
  collect: (sourceEl: HTMLElement | null) => boolean;
};

/** 等一段时间 */
const delay = (ms: number): Promise<void> =>
  new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });

/** 读图片本身的宽高比：截图是本地 data URL，解码通常只差一帧 */
const aspectOfImage = (dataUrl: string): Promise<number> =>
  new Promise<number>((resolve) => {
    const probe = new Image();

    probe.onload = () => {
      const ratio =
        probe.naturalWidth > 0 && probe.naturalHeight > 0
          ? probe.naturalWidth / probe.naturalHeight
          : FALLBACK_ASPECT;

      resolve(ratio);
    };

    probe.onerror = () => resolve(FALLBACK_ASPECT);
    probe.src = dataUrl;
  });

/** 卡片内容区的尺寸：按图片比例取视口内的最大矩形 */
const cardSizeOf = (aspect: number) => {
  let width = Math.min(CARD_MAX_WIDTH, window.innerWidth * CARD_VIEWPORT_WIDTH);
  let height = width / aspect;
  const maxHeight = Math.min(
    CARD_MAX_HEIGHT,
    window.innerHeight * CARD_VIEWPORT_HEIGHT,
  );

  if (height > maxHeight) {
    height = maxHeight;
    width = height * aspect;
  }

  return {
    height: Math.max(1, Math.round(height)),
    width: Math.max(1, Math.round(width)),
  };
};

/** 造一张居中的玻璃卡片：外层定住视口，卡片本身带模糊与半透明白边 */
const buildCard = (dataUrl: string, aspect: number) => {
  const { height, width } = cardSizeOf(aspect);
  const layer = document.createElement('div');
  const card = document.createElement('div');
  const image = document.createElement('img');

  Object.assign(layer.style, {
    alignItems: 'center',
    display: 'flex',
    inset: '0',
    justifyContent: 'center',
    pointerEvents: 'none',
    position: 'fixed',
    willChange: 'transform, opacity',
    zIndex: String(DOCK_FLY_Z_INDEX),
  } satisfies Partial<CSSStyleDeclaration>);
  Object.assign(card.style, {
    background: 'rgba(255, 255, 255, 0.18)',
    border: '1px solid rgba(255, 255, 255, 0.42)',
    borderRadius: '18px',
    boxShadow:
      '0 24px 70px rgba(0, 0, 0, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.45)',
    boxSizing: 'border-box',
    height: `${height + CARD_PADDING * 2}px`,
    padding: `${CARD_PADDING}px`,
    width: `${width + CARD_PADDING * 2}px`,
    willChange: 'transform, opacity',
  } satisfies Partial<CSSStyleDeclaration>);
  /* Safari 仍要前缀：少了这一行，玻璃在 Safari 里就是一块白方块 */
  card.style.setProperty(
    '-webkit-backdrop-filter',
    'blur(26px) saturate(180%)',
  );
  card.style.backdropFilter = 'blur(26px) saturate(180%)';

  image.alt = '';
  image.draggable = false;
  image.src = dataUrl;
  Object.assign(image.style, {
    background: 'rgba(0, 0, 0, 0.16)',
    borderRadius: '12px',
    display: 'block',
    height: '100%',
    objectFit: 'cover',
    width: '100%',
  } satisfies Partial<CSSStyleDeclaration>);

  card.appendChild(image);
  layer.appendChild(card);
  document.body.appendChild(layer);

  return { card, layer };
};

/**
 * 截图落盘后的入场：玻璃卡片亮相 → 停留 → 飞进程序坞。
 *
 * @returns 动画走完（或已被跳过）时 resolve；不阻塞截图流程
 */
export const flyCaptureToDock = async ({
  collect,
  dataUrl,
  entryId,
}: CaptureDockOptions): Promise<void> => {
  if (prefersReducedMotion()) {
    /* 不摆卡片，但仍要把坞条展开一回：新条目自己不会露出来，用户看不到这张已经收进去 */
    collect(document.createElement('div'));

    return;
  }

  const aspect = await aspectOfImage(dataUrl);
  const { card, layer } = buildCard(dataUrl, aspect);

  try {
    const enter = card.animate(
      [
        { opacity: 0, transform: 'translate3d(0, 18px, 0) scale(0.94)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
      ],
      {
        duration: CARD_ENTER_DURATION,
        easing: MOTION_EASING.emphasized,
        fill: 'both',
      },
    );

    await settleAnimation(enter, CARD_ENTER_DURATION);
    await delay(CARD_HOLD_DURATION);

    /* 收条目不成功：坞满了，卡片原地淡出（提示已由 collect 发出） */
    if (!collect(card)) {
      const exit = card.animate(
        [
          { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
          { opacity: 0, transform: 'translate3d(0, 0, 0) scale(0.96)' },
        ],
        {
          duration: CARD_EXIT_DURATION,
          easing: MOTION_EASING.exit,
          fill: 'both',
        },
      );

      await settleAnimation(exit, CARD_EXIT_DURATION, true);

      return;
    }

    /* 飞入用同一块卡片做克隆：先起动画（克隆在这一步同步拷出），再把原卡片藏掉 */
    const flight = flyWindowToDock(card, entryId);

    card.style.visibility = 'hidden';
    await Promise.race([flight, delay(FLIGHT_TIMEOUT)]);
  } finally {
    layer.remove();
  }
};
