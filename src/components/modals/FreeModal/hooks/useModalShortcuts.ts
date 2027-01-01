/**
 * 阅读类弹窗的整套键盘口径，只在这里定义一次：业务弹窗不各自补快捷键。
 *
 * - `Esc`：默认关窗（由 Mantine `Modal` 的 `closeOnEscape` 负责）；业务接管时
 *   （`onRequestEscape`，如裁剪先退模式）改在这里执行、这一下不关窗。
 *   浏览器整屏里的 Esc 被浏览器吞掉、页面收不到 keydown，由 `useEscapeOnFullscreenExit`
 *   按 `fullscreenchange` 反推后走同一口径，不在这套监听里；
 * - **空格**：关窗；弹窗能收起到置物架时改走 `onDismiss`（最小化，不关条目），
 *   给了 `onSpaceClose` 时改走它（与行尾 X 同一口径：关窗、条目留着），
 *   给了媒体能力时改为播放 / 暂停。并 `preventDefault` 掉浏览器
 *   「空格 = 点击当前焦点按钮」的默认行为——焦点常留在 header 图标上，不拦的话按空格会莫名
 *   翻到下一条 / 切了全屏；
 * - **`[` / `【`、`]` / `】` 上一篇 / 下一篇**（有 `nav`、没被禁用、且 `navKeys` 没关时）；
 *   给了 `bracketNav` 的窗（点图标打开的置物架恢复窗）改走它：方括号与 `←` / `→` 同一条路
 *   切置物架条目，不再翻窗内内容；
 * - **`←` / `→`**：给了 `onSeek` 时整组交给它快进 / 后退（压过翻篇与「切置物架条目」，
 *   翻篇只剩方括号，切架条目改走 `⌘←` / `⌘→`）；置物架视频窗只在播放中或全屏时给，
 *   暂停时没给，落到下面那支用 `arrowNav` 切置物架条目；普通弹窗默认同方括号翻篇；
 * - **`F` 全屏开关**（有全屏按钮时）；
 * - **`L` 开合内容列表**（调用方给了 `onToggleList` 时）：Markdown 文件列表 / 图片列表 / 视频选集
 *   都走这一个键，弹层与开合状态归调用方；
 * - **`M` 切置物架**（能收架的窗）：已收录 -> 从置物架移除，未收录 -> 加入（按系统设置那一档），
 *   与 header 那颗横线按钮同一动作；媒体窗（视频预览）也一样——静音只有播放器控制栏的音量按钮，
 *   外壳不占这个键。**`S` 显隐面板**（视频预览的目录列）、**`Enter` 截图**都是调用方给了动作才生效；
 * - **`C` 复制**（调用方给了复制文本时）：与 header 的复制按钮同一口径，写进剪贴板并给一条提示；
 * - **`Delete` / `Backspace` 删除**（调用方给了删除请求时）：只触发确认，不直接删。
 *   两个键都认：`Delete` 是键盘右侧的 Forward Delete，macOS 键盘上印着「delete」的那一颗
 *   发出来的是 `Backspace`，只认一个会让另一半人觉得「快捷键没反应」。
 *
 * 放行口径统一：带 ⌘ / Ctrl / Alt 的组合键归浏览器或系统；正在输入（输入框、可编辑区）
 * 时字符属于输入本身；按住不放的连发不算下一次。`disabled` 是业务侧的整组开关
 * （加载中、上层浮层开着），空格关窗另由 `closeOnSpace` 单独把关。
 *
 * 复制 / 删除之所以收进外壳，而不是留在某个业务弹窗：两处弹窗都要用同一套键位，
 * 留在一处就会出现「笔记页能用、记录详情不能用」。
 */

import { useEffect } from 'react';

import { COPY_FAILED_NOTICE_ID } from '@/components/buttons/CopyIconButton/constants';
import { COPY_FEEDBACK_DURATION, copyText } from '@/utils/clipboard';
import { isTypingTarget } from '@/utils/typing-target';
import { notify } from '@/utils/notify';

import type { FreeModalNav, FreeModalSeekDirection } from '../types';
import { COPY_SUCCESS_NOTICE_ID } from '../constants';

/** 上一篇的按键：中文输入法下同一个物理键打出全角方括号，两种形态都认 */
const PREVIOUS_KEYS = new Set(['[', '【']);

/** 下一篇的按键：理由同上 */
const NEXT_KEYS = new Set([']', '】']);

/** 删除键的两种形态：Forward Delete 与 macOS 键盘上的 delete（Backspace） */
const REMOVE_KEYS = new Set(['Delete', 'Backspace']);

/** 方向键 → 快进 / 后退的方向：给了 `onSeek` 之后这两个键归媒体 */
const ARROW_SEEK_DIRECTION: Record<string, FreeModalSeekDirection | undefined> = {
  ArrowLeft: 'backward',
  ArrowRight: 'forward',
};

/** 复制键 */
const COPY_KEY = 'c';

/** 切置物架键 */
const SHELF_KEY = 'm';

/** 内容列表键：三扇预览弹窗共用（Markdown 文件列表 / 图片列表 / 视频选集） */
const LIST_KEY = 'l';

/** 截图键：回车 */
const CAPTURE_KEY = 'Enter';

/** 复制失败时固定的提示文案 */
const COPY_FAILED_MESSAGE = '复制失败，请手动复制';

/** 整套快捷键的入参 */
type ModalShortcutsOptions = {
  /** 弹窗开着才吃键 */
  enabled: boolean;
  /** 整组收掉（加载中、上层浮层开着时由调用方传 true） */
  disabled: boolean;
  /** 空格是否关窗（默认跟随 Esc 的开关） */
  closeOnSpace: boolean;
  /** 关窗 */
  onClose: () => void;
  /** 空格被「收起到置物架」接管时走它；不传则仍然关窗 */
  onDismiss?: () => void;
  /**
   * 空格触发「真关」（与行尾 X 同一口径，架窗连条目一起移除）：给了它压过 `onDismiss`，
   * 不再收回置物架。
   */
  onSpaceClose?: () => void;
  /** 翻页配置；不传表示这扇窗没有翻页 */
  nav?: FreeModalNav;
  /**
   * 方括号那套翻篇（`[` / `]`）走 `nav` 是否生效，默认生效。
   * 置物架恢复出来的窗口传 `false`：这类窗的「上一个 / 下一个」只指置物架条目，
   * 方括号改走 `bracketNav`（同一份步进）、方向键走 `arrowNav`，内容翻篇不再挂方括号。
   */
  navKeys?: boolean;
  /**
   * 左右方向键的去向：置物架恢复出来的窗口用它切置物架条目；
   * 给了 `onSeek` 时方向键归媒体（压过它），切架条目改走 `⌘←` / `⌘→` 与方括号。
   */
  arrowNav?: FreeModalNav;
  /**
   * 方括号的去向：给了它，`[` / `]` 就按它走（置物架窗口传与 `arrowNav` 同一份步进——
   * 架窗的「上一个 / 下一个」只有一种含义）。不传仍按 `nav` + `navKeys` 翻窗内内容。
   */
  bracketNav?: FreeModalNav;
  /** 切换全屏；不传表示没有全屏按钮 */
  onToggleFullscreen?: () => void;
  /** 切换播放 / 暂停；传了之后空格归媒体，不再关窗 */
  onTogglePlay?: () => void;
  /**
   * `m` 切置物架：已收录 -> 从置物架移除，未收录 -> 加入（按系统设置那一档）。
   * 音视频窗也吃这个键（静音只走播放器控制栏的音量按钮）；业务 `extraKeys` 里也写了 `m` 时更优先。
   */
  onToggleShelf?: () => void;
  /** 截当前画面（`Enter`，视频预览用来存帧）；不传则该键不动作 */
  onCapture?: () => void;
  /**
   * 开合「这一窗的内容列表」（`L`）：三扇预览弹窗共用这一个键，
   * 弹层与开合状态归业务，外壳只管键位；不传则该键不动作。
   */
  onToggleList?: () => void;
  /** 方向键快进 / 后退：传了之后 ← / → 一律归它，翻篇与切架条目都不再吃方向键 */
  onSeek?: (direction: FreeModalSeekDirection) => void;
  /** 复制能力：要写进剪贴板的文本；不传表示没有复制按钮 */
  copy?: string;
  /** 复制成功的提示文案；不传用一句通用文案 */
  copyMessage?: string;
  /** 删除请求：不传表示没有删除按钮（有按钮才有这个键） */
  onRequestDelete?: (() => void) | null;
  /** Esc 的接管：给了它，Esc 只执行这个动作、不关窗 */
  onRequestEscape?: (() => void) | null;
  /**
   * 业务自己的单键动作：键名小写，值是要做的事（如 `{ c: 开合收藏面板 }`）。
   * 挂在弹窗这一套监听里、只在这扇窗开着时生效；业务侧不要再自己 `addEventListener`。
   */
  extraKeys?: Readonly<Record<string, () => void>>;
};

/** 监听空格、翻页、全屏、复制与删除键 */
export const useModalShortcuts = ({
  closeOnSpace,
  copy,
  copyMessage = '已复制到剪贴板',
  disabled,
  enabled,
  extraKeys,
  arrowNav,
  bracketNav,
  nav,
  navKeys = true,
  onClose,
  onDismiss,
  onRequestDelete,
  onRequestEscape,
  onSeek,
  onSpaceClose,
  onToggleFullscreen,
  onCapture,
  onToggleShelf,
  onToggleList,
  onTogglePlay,
}: ModalShortcutsOptions): void => {
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    /** 复制并给一条提示：成功走固定 id，连按不叠一屏 */
    const handleCopy = () => {
      if (copy === undefined) {
        return;
      }

      void copyText(copy).then((ok) => {
        notify({
          autoClose: ok ? COPY_FEEDBACK_DURATION : false,
          color: ok ? 'teal' : 'red',
          id: ok ? COPY_SUCCESS_NOTICE_ID : COPY_FAILED_NOTICE_ID,
          message: ok ? copyMessage : COPY_FAILED_MESSAGE,
          title: ok ? '已复制' : '复制失败',
        });
      });
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) {
        return;
      }

      if (isTypingTarget(event.target)) {
        return;
      }

      /*
       * 整组收掉时连空格一起收：上层浮层（如删除确认）开着，
       * 底下的播放器不该还在响应「播放 / 暂停」
       */
      if (disabled) {
        return;
      }

      if (event.key === 'Escape' && onRequestEscape) {
        event.preventDefault();
        onRequestEscape();

        return;
      }

      if (event.key === ' ') {
        if (onTogglePlay) {
          event.preventDefault();
          onTogglePlay();

          return;
        }

        if (closeOnSpace) {
          event.preventDefault();

          if (onSpaceClose) {
            onSpaceClose();
          } else if (onDismiss) {
            onDismiss();
          } else {
            onClose();
          }
        }

        return;
      }

      if (event.key.toLowerCase() === COPY_KEY && copy !== undefined) {
        event.preventDefault();
        handleCopy();

        return;
      }

      if (REMOVE_KEYS.has(event.key) && onRequestDelete) {
        // 拦掉 Backspace 在部分环境下的「浏览器后退」默认行为
        event.preventDefault();
        onRequestDelete();

        return;
      }

      const extra = extraKeys?.[event.key.toLowerCase()];

      if (extra !== undefined) {
        event.preventDefault();
        extra();

        return;
      }

      if (event.key.toLowerCase() === 'f' && onToggleFullscreen) {
        event.preventDefault();
        onToggleFullscreen();

        return;
      }

      /*
       * `l` 开合内容列表：预览弹窗的「这一窗有哪几条」都收在同一层弹层里，
       * 键位与 tooltip 标注一起归这里，业务只给开合动作。
       */
      if (event.key.toLowerCase() === LIST_KEY && onToggleList) {
        event.preventDefault();
        onToggleList();

        return;
      }

      /*
       * `m` 一键切置物架：已收录摘图标、未收录加入。音视频窗同样吃这个键，
       * 业务 `extraKeys` 里也定义时更优先（见上面的分支顺序）。
       */
      if (event.key.toLowerCase() === SHELF_KEY && onToggleShelf) {
        event.preventDefault();
        onToggleShelf();

        return;
      }

      if (event.key === CAPTURE_KEY && onCapture) {
        event.preventDefault();
        onCapture();

        return;
      }

      /*
       * 方向键交给了媒体（视频快进 / 后退）就压过一切：同一时刻只该有一位主人。
       * 置物架视频窗暂停时不给，让回下面那支切架条目（`⌘←` / `⌘→` 任何时候都能切）。
       */
      const seekDirection = onSeek ? ARROW_SEEK_DIRECTION[event.key] : undefined;

      if (seekDirection !== undefined && onSeek) {
        event.preventDefault();
        onSeek(seekDirection);

        return;
      }

      /*
       * 置物架窗口的「切上一条 / 下一条」：方向键与方括号走同一条路，只有一份实现。
       * 给了去向就整组吃掉（只有一条架条目时 `disabled`、无处可切也不落回内容翻篇）——
       * 同一扇窗里「上一个 / 下一个」只能有一个含义。
       * 返回 `false` 表示这一组键没有架条目去向，交给下面的内容翻篇。
       */
      const stepShelf = (target: FreeModalNav | undefined, step: 'prev' | 'next') => {
        if (target === undefined) {
          return false;
        }

        const handler = step === 'prev' ? target.onPrevious : target.onNext;

        if (target.disabled !== true && handler) {
          event.preventDefault();
          handler();
        }

        return true;
      };

      /* 媒体没吃方向键时，← / → 切置物架条目 */
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        if (stepShelf(arrowNav, event.key === 'ArrowLeft' ? 'prev' : 'next')) {
          return;
        }
      }

      /* 方括号与方向键同一条路；架窗里由 `navKeys: false` 关掉内容翻篇，只剩这一个含义 */
      if (PREVIOUS_KEYS.has(event.key) || NEXT_KEYS.has(event.key)) {
        if (
          stepShelf(
            bracketNav,
            PREVIOUS_KEYS.has(event.key) ? 'prev' : 'next',
          )
        ) {
          return;
        }
      }

      if (navKeys === false || nav === undefined || nav.disabled === true) {
        return;
      }

      if (
        PREVIOUS_KEYS.has(event.key) ||
        (onSeek === undefined && event.key === 'ArrowLeft')
      ) {
        if (nav.onPrevious) {
          event.preventDefault();
          nav.onPrevious();
        }

        return;
      }

      if (
        NEXT_KEYS.has(event.key) ||
        (onSeek === undefined && event.key === 'ArrowRight')
      ) {
        if (nav.onNext) {
          event.preventDefault();
          nav.onNext();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    arrowNav,
    bracketNav,
    closeOnSpace,
    copy,
    copyMessage,
    disabled,
    enabled,
    extraKeys,
    nav,
    navKeys,
    onCapture,
    onClose,
    onDismiss,
    onRequestDelete,
    onRequestEscape,
    onSeek,
    onSpaceClose,
    onToggleShelf,
    onToggleFullscreen,
    onToggleList,
    onTogglePlay,
  ]);
};
