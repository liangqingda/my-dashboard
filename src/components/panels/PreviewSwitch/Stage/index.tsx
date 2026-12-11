/**
 * 换块舞台的实现体：靠类组件的 `getSnapshotBeforeUpdate` 在「DOM 里还是上一块」的那一刻拍快照。
 *
 * React 的渲染期不允许读 ref，函数组件也没有「提交前」钩子；而 `getSnapshotBeforeUpdate`
 * 正好跑在提交 DOM 改动之前——这时旧内容还在，整块克隆下来才拿得到它。
 * 提交之后 `componentDidUpdate` 拿到这份快照，叠进舞台播完再收掉。
 *
 * 只动 `transform`：起手几何由共享滑动原语写好，播完剥干净；设置关了动效就整条不跑。
 */

import { Component, createRef } from 'react';

import { cx } from '@/utils/cx';
import {
  clearSlideStyles,
  playSlideIn,
  playSlideOut,
  SLIDE_EXIT_PAD,
  SLIDE_IN_DURATION,
  SLIDE_OUT_DURATION,
  settleSlide,
} from '@/utils/motion-slide';

import type { PreviewSwitchSlide, PreviewSwitchStageProps } from '../types';
import { snapshotPreviewContent } from '../utils/snapshot';

import styles from '../index.scss';

/** 组件自身没有状态；泛型第三位是快照钩子的返回值 */
type StageState = Record<string, never>;

/**
 * 滑动末段放行宿主的 loading：新块滑到最后这点时间已基本到位（`emphasized` 曲线收尾），
 * 提前放出来，转圈就跟滑入一起落地，不会等收场才补、空一拍。
 */
const LOADING_RELEASE_LEAD = 120;

/** 引用层淡入淡出时长：旧块略先淡出，新块随后淡入，重叠极短避免白屏 */
const FADE_IN_DURATION = 200;
const FADE_OUT_DURATION = 150;

class PreviewSwitchStage extends Component<
  PreviewSwitchStageProps,
  StageState,
  PreviewSwitchSlide | null
> {
  private readonly frameRef = createRef<HTMLDivElement>();

  private readonly layerRef = createRef<HTMLDivElement>();

  /** 正在播的那趟：新块又来了就整趟取消，别让两条动画抢同一个框 */
  private running: (() => void) | null = null;

  override getSnapshotBeforeUpdate(
    previous: PreviewSwitchStageProps,
  ): PreviewSwitchSlide | null {
    const { current: layer } = this.layerRef;
    const { direction, enabled, fade, motion, switchKey } = this.props;

    /*
     * `previous.enabled` 也要为真：关着时换过一篇、或「从关到开」同时换，都不该在
     * 刚亮出来的框里先跑一趟滑动。引用层的淡入淡出（`fade`）与滑动互斥，单独放行。
     */
    if (
      (!motion && !fade) ||
      !enabled ||
      !previous.enabled ||
      previous.switchKey === switchKey ||
      layer === null
    ) {
      return null;
    }

    return {
      direction,
      snapshot: snapshotPreviewContent(layer),
    };
  }

  override componentDidUpdate(
    _previous: PreviewSwitchStageProps,
    _state: StageState,
    snapshot: PreviewSwitchSlide | null,
  ): void {
    /* 没换块（只是父层重渲染）就别动正在播的那趟：取消会让画面跳回原位 */
    if (snapshot === null) {
      return;
    }

    this.running?.();
    this.running = null;

    this.play(snapshot);
  }

  override componentWillUnmount(): void {
    this.running?.();
    this.running = null;
  }

  private play({ direction, snapshot }: PreviewSwitchSlide): void {
    const { fade, onSwitchingChange } = this.props;

    /* 引用层：旧块原地淡出、新块原地淡入，不平移 */
    if (fade) {
      this.playFade(snapshot);
      return;
    }

    const { current: frame } = this.frameRef;
    const { current: layer } = this.layerRef;

    if (frame === null || layer === null) {
      return;
    }

    /* 滑动开始：宿主的 loading 先压住，末段与收场再各放回一次 */
    onSwitchingChange?.(true);

    const { node: ghost } = snapshot;

    frame.appendChild(ghost);
    snapshot.restoreScroll();

    const { width } = frame.getBoundingClientRect();
    const incoming = playSlideIn(layer, direction, width);
    const outgoing = playSlideOut(ghost, direction, width + SLIDE_EXIT_PAD);

    /* 放行宿主的 loading：滑动末段先放开一次，收场再兜一次（两次都是 `false`，幂等） */
    const release = () => onSwitchingChange?.(false);
    const releaseTimer = window.setTimeout(
      release,
      Math.max(0, SLIDE_IN_DURATION - LOADING_RELEASE_LEAD),
    );

    let settled = false;

    const cleanup = () => {
      window.clearTimeout(releaseTimer);
      ghost.remove();
      clearSlideStyles(layer);
      clearSlideStyles(ghost);
      release();
    };

    this.running = () => {
      settled = true;
      incoming?.cancel();
      outgoing?.cancel();
      cleanup();
    };

    void Promise.all([
      settleSlide(incoming, SLIDE_IN_DURATION),
      settleSlide(outgoing, SLIDE_OUT_DURATION),
    ]).then(() => {
      if (settled) {
        return;
      }

      this.running = null;
      cleanup();
    });
  }

  private playFade(snapshot: PreviewSwitchSlide['snapshot']): void {
    const { onSwitchingChange } = this.props;
    const { current: frame } = this.frameRef;
    const { current: layer } = this.layerRef;

    if (frame === null || layer === null) {
      return;
    }

    onSwitchingChange?.(true);

    const { node: ghost } = snapshot;

    frame.appendChild(ghost);
    snapshot.restoreScroll();

    let settled = false;

    const cleanup = () => {
      ghost.remove();
      layer.style.opacity = '';
      layer.style.transform = '';
      onSwitchingChange?.(false);
    };

    this.running = () => {
      settled = true;
      cleanup();
    };

    const out = ghost.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: FADE_OUT_DURATION,
      easing: 'ease',
    });
    const inMotion = layer.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: FADE_IN_DURATION,
      easing: 'ease',
    });

    Promise.all([out.finished, inMotion.finished])
      .then(() => {
        if (settled) {
          return;
        }

        this.running = null;
        cleanup();
      })
      .catch(() => cleanup());
  }

  override render() {
    const { children, className } = this.props;

    return (
      <div className={cx(styles.frame, className)} ref={this.frameRef}>
        <div className={styles.layer} ref={this.layerRef}>
          {children}
        </div>
      </div>
    );
  }
}

export default PreviewSwitchStage;
