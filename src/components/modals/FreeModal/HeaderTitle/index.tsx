/**
 * 弹窗 header 的一行：返回、翻页与计数、标题、业务操作组、全屏 / 收坞 / 关闭。
 *
 * 顺序、组间竖线与「有内容才画线」的规则只在这里写一次（见 `../README.md` 的
 * 「header 的顺序与间距」）；外壳只管把状态与动作交进来，业务侧不拼这一行。
 */

import type { ReactNode } from 'react';
import {
  IconArrowLeft,
  IconMaximize,
  IconMinimize,
} from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import GroupDivider from '@/components/buttons/GroupDivider';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';

import CloseAction from '../CloseAction';
import DockAction from '../DockAction';
import HeaderNav from '../HeaderNav';
import type {
  FreeModalBack,
  FreeModalFullscreen,
  FreeModalNav,
} from '../types';

import styles from '../index.scss';

/** header 图标的尺寸与线宽：翻页、全屏、关闭同一档 */
const ICON_SIZE = 15;
const STEP_ICON_SIZE = 16, ICON_STROKE = 1.9;

/** 翻页的默认快捷键提示，只进 tooltip */
const NAV_SHORTCUT_HINT = '[ / ← · ] / →';

type HeaderTitleProps = {
  /** 叠在父弹窗之上的那一层才给：最左的「返回上一层」 */
  back?: FreeModalBack;
  /** 收坞按钮画不画（有 `dock` 描述符才算） */
  canMinimize: boolean;
  closeButton: boolean;
  closeLabel: string;
  /** 窗里正显示的那一条在不在坞里 */
  collected: boolean;
  /** 收坞按钮的口径：只加入 / 加入并关闭（未收录时按系统设置） */
  collectOnly: boolean;
  dockDisabled: boolean;
  fullscreen?: FreeModalFullscreen;
  headerActions?: ReactNode;
  headerSecondary?: ReactNode;
  headerFixedLeading?: ReactNode;
  headerFixedTail?: ReactNode;
  headerTail?: ReactNode;
  /** 翻页与计数；不传则 header 只有标题 */
  nav?: FreeModalNav;
  /** 行尾 X 的收场动作（与 Esc / 遮罩同一份编排） */
  onClose: () => void;
  onDockAction: () => void;
  tipDark: boolean;
  title: string;
};

const HeaderTitle = ({
  back,
  canMinimize,
  closeButton,
  closeLabel,
  collected,
  collectOnly,
  dockDisabled,
  fullscreen,
  headerActions,
  headerSecondary,
  headerFixedLeading,
  headerFixedTail,
  headerTail,
  nav,
  onClose,
  onDockAction,
  tipDark,
  title,
}: HeaderTitleProps) => {
  const fullscreenToggleVisible = fullscreen?.showToggle !== false;
  const hasCustomActions = Boolean(headerActions || headerTail || headerSecondary);
  /** 第二组操作自成一组：与第一组都有内容时，两组之间画一条竖线（一边空着就不画，免得留孤线） */
  const secondarySplit = Boolean(headerActions && headerSecondary);
  const hasFixedActions = Boolean(
    (fullscreen && fullscreenToggleVisible) ||
      canMinimize ||
      headerFixedLeading ||
      headerFixedTail,
  );
  const navHint = nav?.shortcutHint ?? NAV_SHORTCUT_HINT;
  const tip = (label: string): string => `${label}（${navHint}）`;

  return (
    <div className={styles.titleRow}>
      {/* 「返回上一层」：与翻页是两件事（一层是离开、一层是翻），中间用竖线隔开 */}
      {back ? (
        <>
          <FreeIconAction
            label={back.label ?? '返回'}
            onClick={back.onClick ?? onClose}
            tipDark={tipDark}
            tooltipLabel={back.hint ?? back.label ?? '返回'}
          >
            <IconArrowLeft size={STEP_ICON_SIZE} stroke={ICON_STROKE} />
          </FreeIconAction>
          {nav ? <GroupDivider isOnMedia={tipDark} /> : null}
        </>
      ) : null}
      {nav ? (
        <HeaderNav
          iconSize={STEP_ICON_SIZE}
          iconStroke={ICON_STROKE}
          nav={nav}
          tip={tip}
          tipDark={tipDark}
        />
      ) : null}
      <FreeTruncatedText
        className={styles.fileName}
        inline
        position="bottom"
        text={title}
        tipDark={tipDark}
      />
      <span className={styles.titleGap} />
      {headerActions ? (
        <div className={styles.actions}>{headerActions}</div>
      ) : null}
      {secondarySplit ? <GroupDivider isOnMedia={tipDark} /> : null}
      {headerSecondary}
      {headerTail}
      {/* 页面定制操作与弹窗固定操作分成两组，不让业务按钮和全屏 / 收录挤在一起 */}
      {hasCustomActions && hasFixedActions ? (
        <GroupDivider isOnMedia={tipDark} />
      ) : null}
      {/* 固定组的开头位：与全屏 / 收坞同一组，贴在组间竖线右边 */}
      {headerFixedLeading}
      {canMinimize ? (
        <DockAction
          collectOnly={collectOnly}
          collected={collected}
          disabled={dockDisabled}
          iconSize={ICON_SIZE}
          iconStroke={ICON_STROKE}
          onClick={onDockAction}
          tipDark={tipDark}
        />
      ) : null}
      {/* 固定组的中段位：与收坞 / 全屏同一组，贴着收坞按钮右边 */}
      {headerFixedTail}
      {/* 全屏固定在整排最右（只隔着关闭前那条分界）：窗口形态里最常用的一颗 */}
      {fullscreen && fullscreenToggleVisible ? (
        <FreeIconAction
          label={fullscreen.active ? '退出全屏' : '全屏'}
          onClick={fullscreen.onToggle}
          tipDark={tipDark}
          tooltipLabel={fullscreen.active ? '退出全屏（F）' : '全屏（F）'}
        >
          {fullscreen.active ? (
            <IconMinimize size={ICON_SIZE} stroke={ICON_STROKE} />
          ) : (
            <IconMaximize size={ICON_SIZE} stroke={ICON_STROKE} />
          )}
        </FreeIconAction>
      ) : null}
      {/* 关闭前只画一条分界；没有关闭按钮或右侧没图标时不画，免得留孤线 */}
      {closeButton && (hasCustomActions || hasFixedActions) ? (
        <GroupDivider isOnMedia={tipDark} />
      ) : null}
      {closeButton ? (
        <CloseAction
          iconSize={ICON_SIZE}
          iconStroke={ICON_STROKE}
          label={closeLabel}
          onClick={onClose}
          tipDark={tipDark}
        />
      ) : null}
    </div>
  );
};

export default HeaderTitle;
