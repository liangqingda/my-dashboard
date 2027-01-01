import { Fragment, useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import {
  Title,
  Tooltip,
  UnstyledButton,
} from '@mantine/core';
import { IconMaximize, IconMinimize, IconRefresh } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import GroupDivider from '@/components/buttons/GroupDivider';
import FreeChoice from '@/components/fields/FreeChoice';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { useStoredState } from '@/hooks/useStoredState';
import { cx } from '@/utils/cx';
import { FLAG_CODEC } from '@/utils/local-storage';
import { pageFullscreenKey } from '@/utils/page-fullscreen';

import { usePageActionShortcuts } from './hooks/usePageActionShortcuts';
import { PageFullscreenContext } from './hooks/usePageFullscreen';
import { usePageRefresh } from './hooks/usePageRefresh';
import type {
  MenuContentCheck,
  MenuContentLayoutProps,
  MenuContentStat,
} from './types';

import styles from './index.scss';

/**
 * 菜单内容页的统一外壳：统一的 14px 12px 内边距、统一的标题排版，
 * 以及「标题 + 内容」的纵向结构。菜单页面不再各自写页面内边距与标题样式，
 * 避免页面之间出现间距分叉。
 * 页面自己在左边立了一块**固定**面板（文件页的待拖拽区，宽 `--page-lead-width`、贴在侧栏右缘）时传
 * `leadingInset`：正文（含标题行）整体让开这一列，面板不会压在内容上。
 *
 * 标题整块本身就是刷新入口：与右侧图标按钮同一个 `refresh`，悬停 / 聚焦文字染主色，
 * 键盘 Tab 聚焦后 Enter / 空格同样触发。
 * 没有可重新读取的数据的页面（现只有置物架页）传 `refreshable={false}`：不画刷新那颗、
 * 标题退回纯文字、`R` 也不动作——留一颗点下去只弹出「无需刷新」的按钮等于给了个假入口。
 * 标题右侧固定放「刷新当前页面」与「全屏 / 退出全屏」两个图标按钮：
 * 刷新通知当前页面重新取数，等取数结束再提示「已刷新 / 失败」，点了立刻转圈给出进行中的反馈；
 * 全屏状态按当前路由记在 localStorage（各菜单页互不影响），刷新页面重新进入后保持上次的状态，
 * 只把页面根元素铺满视口（覆盖顶栏与侧栏），页面内部结构与内容不换一套
 * （个别部分要跟着全屏改形态的，读 `usePageFullscreen()` 自己调），
 * 点了再点、按 `F` 或全屏时按 Esc 退出。刷新按 `R`、全屏按 `F` 有同一套快捷键。
 * 页面自己的按钮（如服务页「重启 agent」）通过 `actions` 传入，排在这两个按钮之前；
 * 有页面按钮时，它们与内置按钮之间用一条 `GroupDivider` 组间竖线隔开。
 * 标题右侧还可以再带一组 `stats`（页面的补充指标，如文件页的「存储 13.78 GB 可用 ｜
 * 内存 2.35 / 8 GB ｜ 交换 3.02 / 4 GB 已用 ｜ 压缩 2.05 GB ｜ 压力 中」）：
 * 每条是「标签 + 值」，标签做成细描边的小标签说明这是哪一项，条目之间同样用 `GroupDivider`；
 * 标签传空串则整条只显示值（纯文本指标）；条目带 `hint` 时，悬停标签弹一条解释（光标给 `help`）
 * ——标签只说名字，口径与坑放在 tip 里；值用 `--app-ink-soft` 再稀释一档的墨色（补充信息不与标题
 * 抢亮度）、放不下才尾部省略并弹 tip，`tone` 可把值切成运行绿 / 异常红；这套样式与截断统一由
 * 本组件决定，页面只拼指标数组。
 * 指标后面还能再挂一组 `checks`（页面级开合开关，如置物架页的「全部展开」）：
 * 与指标同一行、同一档小字，前面多一枚复选框，勾选 / 半选 / 未选三档由页面给，
 * 外观走全站那一份 `FreeChoice`——别在页面里自己拼 `Checkbox`。
 *
 * 全屏状态同时经 `PageFullscreenContext` 递给内容区：页面里要在全屏时换形态的部分读
 * `usePageFullscreen()`（见本文件末尾的导出），不要自己去读那份存储——它只在挂载时读一次，
 * 按按钮改了状态不会跟着变。
 */
/** 一条指标的标签：带悬停解释的弹 tip，没有解释的只是说明文字；纯文本指标不传标签 */
const renderStatLabel = (stat: MenuContentStat) => {
  if (stat.label === '') {
    return null;
  }

  if (stat.hint === undefined) {
    return <span className={styles.statLabel}>{stat.label}</span>;
  }

  return (
    <Tooltip
      arrowSize={5}
      label={stat.hint}
      offset={8}
      position="bottom"
      withArrow
    >
      <span className={cx(styles.statLabel, styles.statLabelHinted)}>
        {stat.label}
      </span>
    </Tooltip>
  );
};

/** 指标值：强调色由 tone 定，截断交给 FreeTruncatedText */
const renderStatValue = (stat: MenuContentStat) => (
  <FreeTruncatedText
    className={cx(
      styles.statValue,
      stat.tone === 'ok' && styles.statValueOk,
      stat.tone === 'danger' && styles.statValueDanger,
    )}
    ellipsis="end"
    inline
    text={stat.value}
  />
);

/**
 * 一条指标的外壳：传了 `onToggle` 就是可点的筛选按钮（整条标签 + 值一起响应），
 * 否则只是只读的展示条目。选中态的描边与底色只在这里定一次。
 */
const renderStat = (stat: MenuContentStat) => {
  if (stat.onToggle === undefined) {
    return (
      <span className={styles.stat}>
        {renderStatLabel(stat)}
        {renderStatValue(stat)}
      </span>
    );
  }

  return (
    <button
      aria-pressed={stat.active}
      className={cx(styles.stat, styles.statButton, stat.active && styles.statActive)}
      onClick={stat.onToggle}
      type="button"
    >
      {renderStatLabel(stat)}
      {renderStatValue(stat)}
    </button>
  );
};

/**
 * 一条勾选项：复选框 + 一词标签，三档勾选态、热区与悬停解释都交给全站那一份 `FreeChoice`。
 * 外面这层只做基线对齐（`.stats` 按基线摆指标，方框不跟着文字基线走）。
 */
const renderCheck = (check: MenuContentCheck) => (
  <span className={styles.check}>
    <FreeChoice
      checked={check.checked}
      control="checkbox"
      disabled={check.disabled}
      hint={check.hint}
      indeterminate={check.indeterminate}
      label={check.label}
      onChange={check.onChange}
    />
  </span>
);

const MenuContentLayout = ({
  actions,
  checks = [],
  children,
  fill = false,
  leadingInset = false,
  onEscape,
  onNavigateParent,
  onSpace,
  onToggleFilter,
  onToggleFavorites,
  refreshable = true,
  stats = [],
  title,
}: MenuContentLayoutProps) => {
  /** 刷新按钮的进行中状态与结果提示 */
  const { refreshing, refresh } = usePageRefresh();

  /** 全屏状态按当前路由分开存：每个菜单页各自记住自己上次是否全屏 */
  const { pathname } = useLocation();
  const [fullscreen, setFullscreen] = useStoredState(
    pageFullscreenKey(pathname),
    FLAG_CODEC,
  );

  /** 页面容器：快捷键只响应落点在本页内的按键，弹窗等浮层接管焦点时放行 */
  const pageRef = useRef<HTMLDivElement | null>(null);

  /** 页面级快捷键：`R` 刷新、`F` 切换全屏；页面可选再挂筛选 / 收藏面板与上级目录 */
  usePageActionShortcuts({
    containerRef: pageRef,
    // 全屏时 Esc 归「退出全屏」（下面那支监听），页面自己的 Esc 让位
    onEscape: fullscreen ? undefined : onEscape,
    onNavigateParent,
    onRefresh: refreshable ? refresh : undefined,
    onSpace,
    onToggleFilter,
    onToggleFavorites,
    onToggleFullscreen: () => setFullscreen(!fullscreen),
  });

  // 全屏期间才监听 Esc：只在铺满时才有「退出」语义，平时不抢按键
  useEffect(() => {
    if (!fullscreen) {
      return;
    }

    const exitOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFullscreen(false);
      }
    };

    window.addEventListener('keydown', exitOnEscape);

    return () => window.removeEventListener('keydown', exitOnEscape);
  }, [fullscreen, setFullscreen]);

  return (
    <div
      className={cx(
        styles.page,
        fill && styles.fill,
        fullscreen && styles.fullscreen,
        leadingInset && styles.withLead,
      )}
      ref={pageRef}
    >
      <div className={styles.titleBar}>
        <div className={styles.heading}>
          <Title className={styles.title} order={2}>
            {refreshable ? (
              <UnstyledButton
                aria-busy={refreshing || undefined}
                className={styles.titleButton}
                onClick={refresh}
              >
                {title}
              </UnstyledButton>
            ) : (
              title
            )}
          </Title>
          {stats.length > 0 || checks.length > 0 ? (
            <div className={styles.stats}>
              {stats.map((stat, index) => (
                <Fragment key={`stat:${stat.label}`}>
                  {index > 0 ? <GroupDivider /> : null}
                  {renderStat(stat)}
                </Fragment>
              ))}
              {checks.map((check, index) => (
                <Fragment key={`check:${check.label}`}>
                  {stats.length > 0 || index > 0 ? <GroupDivider /> : null}
                  {renderCheck(check)}
                </Fragment>
              ))}
            </div>
          ) : null}
        </div>
        <div className={styles.actions}>
          {actions}
          {actions ? <GroupDivider /> : null}
          {refreshable ? (
            <FreeIconAction
              ariaBusy={refreshing}
              className={cx(refreshing && styles.spinning)}
              label="刷新当前页面"
              onClick={refresh}
              tooltipLabel="刷新当前页面（R）"
            >
              <IconRefresh size={16} stroke={1.9} />
            </FreeIconAction>
          ) : null}
          <FreeIconAction
            label={fullscreen ? '退出全屏' : '全屏查看当前页面'}
            onClick={() => setFullscreen(!fullscreen)}
            tooltipLabel={
              fullscreen ? '退出全屏（Esc / F）' : '全屏查看当前页面（F）'
            }
          >
            {fullscreen ? (
              <IconMinimize size={16} stroke={1.9} />
            ) : (
              <IconMaximize size={16} stroke={1.9} />
            )}
          </FreeIconAction>
        </div>
      </div>
      <div className={styles.body}>
        <PageFullscreenContext.Provider value={fullscreen}>
          {children}
        </PageFullscreenContext.Provider>
      </div>
    </div>
  );
};

export default MenuContentLayout;

/** 页面内部要跟着全屏换一套形态（不受外壳统一排版约束的部分）时读它 */
export { usePageFullscreen } from './hooks/usePageFullscreen';

export type { MenuContentCheck, MenuContentStat } from './types';
