/**
 * 截图 → 置物架：先把刚截下的那一帧摆成一张居中的毛玻璃卡片，停一下，再整块飞进
 * 置物架新条目摆出的虚位。
 *
 * 截图没有「源头方块」可克隆（画面一直在动），所以起点由这里自己造：玻璃卡片里放
 * 这张截图。卡片大小按调用方给的「播放器内容区」算（默认那一块的 50%，可在设置里
 * 调三档），中心也落在内容区中心，而不是视口中心。卡片亮完把同一块 DOM 交给置物架的
 * 飞入动画（`flyWindowToShelf`），落定后由图标接管，卡片与飞行克隆一起销毁。
 *
 * 置物架拒收（整架 / 该类别已满）时不飞：卡片原地淡出，提示由 `collect` 自己发。
 * `prefers-reduced-motion` 时不摆卡片，直接收条目。
 */

import { MOTION_EASING } from '@/utils/motion-easing';
import { prefersReducedMotion } from '@/utils/motion-geometry';
import { settleAnimation } from '@/utils/motion-settle';

import { SHELF_FLY_DURATION, SHELF_FLY_Z_INDEX } from '../constants';

import { flyWindowToShelf } from './shelf-fly';

/** 卡片进场：整块玻璃在动，走「面板 / 毛玻璃」那一档 */
const CARD_ENTER_DURATION = 240;
/** 卡片停留：让人看清截的是哪一帧，再把同一块交给飞入 */
const CARD_HOLD_DURATION = 420;
/** 置物架拒收时淡出：退场比进场快 */
const CARD_EXIT_DURATION = 140;
/** 玻璃层留白（px）：这一圈才是「毛玻璃」看得见的部分 */
const CARD_PADDING = 10;
/** 卡片档位的兜底区间（与设置里的三档一致）：脏值不会把卡片摆出画面 */
const MIN_CARD_SCALE = 0.3;
const MAX_CARD_SCALE = 0.7;
/** 解不出图片尺寸时的兜底比例 */
const FALLBACK_ASPECT = 16 / 9;
/** 飞行超时的兜底：页面在后台时 WAAPI 会冻结，不能让卡片永远留在 DOM 里 */
const FLIGHT_TIMEOUT = SHELF_FLY_DURATION + 200;

/** 收进置物架的入参 */
type CaptureShelfOptions = {
  /** 当前播放器内容区的矩形：卡片的尺寸与中心都按它算；没有就退回视口 */
  anchorRect: DOMRect | null;
  /** 卡片初始大小：播放器内容区的比例（0.3–0.7） */
  cardScale: number;
  /** 刚截下的那一帧（PNG data URL） */
  dataUrl: string;
  /** 这一条在置物架里的 id：飞入动画按它找虚位 */
  entryId: string;
  /** 这一趟要不要飞进置物架虚位：全屏时置物架不露出来，卡片在原地淡出，条目照收 */
  flight: boolean;
  /** 把条目收进置物架；返回是否真的收进去，拒收时卡片不飞 */
  collect: (sourceEl: HTMLElement | null) => boolean;
};

/** 等一段时间 */
const delay = (ms: number): Promise<void> =>
  new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });

/** 卡片原地淡出：收不进架（拒收）与全屏里不飞回架，都是这一趟收场 */
const fadeCardOut = async (card: HTMLElement): Promise<void> => {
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
};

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

/**
 * 卡片内容区的尺寸与位置：取「播放器内容区」按 `cardScale` 缩出的矩形，
 * 按图片比例取最大可用块，再在内容区里居中。没有内容区时退回视口。
 */
const cardRectOf = (
  aspect: number,
  cardScale: number,
  anchorRect: DOMRect | null,
) => {
  const anchor =
    anchorRect !== null && anchorRect.width > 0 && anchorRect.height > 0
      ? anchorRect
      : {
          height: window.innerHeight,
          left: 0,
          top: 0,
          width: window.innerWidth,
        };
  const scale = Math.min(MAX_CARD_SCALE, Math.max(MIN_CARD_SCALE, cardScale));
  const maxWidth = anchor.width * scale;
  const maxHeight = anchor.height * scale;
  let width = maxWidth;
  let height = width / aspect;

  if (height > maxHeight) {
    height = maxHeight;
    width = height * aspect;
  }

  return {
    height: Math.max(1, Math.round(height)),
    left:
      anchor.left + (anchor.width - width - CARD_PADDING * 2) / 2,
    top: anchor.top + (anchor.height - height - CARD_PADDING * 2) / 2,
    width: Math.max(1, Math.round(width)),
  };
};

/** 造一张居中的玻璃卡片：定在播放器内容区中心，卡片本身带模糊与半透明白边 */
const buildCard = (
  dataUrl: string,
  aspect: number,
  cardScale: number,
  anchorRect: DOMRect | null,
) => {
  const rect = cardRectOf(aspect, cardScale, anchorRect);
  const layer = document.createElement('div');
  const card = document.createElement('div');
  const image = document.createElement('img');

  Object.assign(layer.style, {
    inset: '0',
    pointerEvents: 'none',
    position: 'fixed',
    willChange: 'transform, opacity',
    zIndex: String(SHELF_FLY_Z_INDEX),
  } satisfies Partial<CSSStyleDeclaration>);
  Object.assign(card.style, {
    background: 'rgba(255, 255, 255, 0.18)',
    border: '1px solid rgba(255, 255, 255, 0.42)',
    borderRadius: '18px',
    boxShadow:
      '0 24px 70px rgba(0, 0, 0, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.45)',
    boxSizing: 'border-box',
    height: `${rect.height + CARD_PADDING * 2}px`,
    left: `${rect.left}px`,
    padding: `${CARD_PADDING}px`,
    position: 'fixed',
    top: `${rect.top}px`,
    width: `${rect.width + CARD_PADDING * 2}px`,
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
 * 截图落盘后的入场：玻璃卡片亮相 → 停留 → 飞进置物架。
 *
 * 全屏（整屏 / 网页全屏）时不飞（`flight: false`）：那一趟置物架条本就不该露出来，
 * 没有虚位可落。卡片照样亮相、停留，然后原地淡出，条目照收——「收进去了」由条目数与
 * 保存提示交代，不为这一个图标把架条顶到全屏画面上。
 *
 * @returns 动画走完（或已被跳过）时 resolve；不阻塞截图流程
 */
export const flyCaptureToShelf = async ({
  anchorRect,
  cardScale,
  collect,
  dataUrl,
  entryId,
  flight,
}: CaptureShelfOptions): Promise<void> => {
  if (prefersReducedMotion()) {
    /* 不摆卡片，但仍要把架条展开一回（全屏时不展开）：新条目自己不会露出来，用户看不到这张已经收进去 */
    collect(flight ? document.createElement('div') : null);

    return;
  }

  const aspect = await aspectOfImage(dataUrl);
  const { card, layer } = buildCard(dataUrl, aspect, cardScale, anchorRect);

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

    /* 收条目不成功：该类格位满了，卡片原地淡出（提示已由 collect 发出） */
    if (!collect(flight ? card : null)) {
      await fadeCardOut(card);

      return;
    }

    /* 全屏里不顶出置物架：卡片留在原处淡出，条目已经在架里 */
    if (!flight) {
      await fadeCardOut(card);

      return;
    }

    /* 飞入用同一块卡片做克隆：先起动画（克隆在这一步同步拷出），再把原卡片藏掉 */
    const flying = flyWindowToShelf(card, entryId);

    card.style.visibility = 'hidden';
    await Promise.race([flying, delay(FLIGHT_TIMEOUT)]);
  } finally {
    layer.remove();
  }
};
