/**
 * 预览弹窗 header 的第一组操作（阅读类）：Markdown 文件列表 / 复制相对路径 / 隔空投送 /
 * 筛选正文 /
 * 正文字号 / 文档内交互方式（同文档锚点 + 折叠块）/ 刷新正文。
 *
 * 只管排布与出现条件；每个按钮自己带弹层与状态。编辑与删除另成一组，不在这一组里
 * （弹窗的 `headerSecondary` + `headerTail`，两组之间由外壳画一条竖线）。
 */

import { IconRefresh } from '@tabler/icons-react';

import AirDropButton from '@/components/buttons/AirDropButton';
import CopyIconButton from '@/components/buttons/CopyIconButton';
import FilterButton from '@/components/buttons/FilterButton';
import FreeIconAction from '@/components/buttons/FreeIconAction';
import { DOCK_POPOVER_Z_INDEX } from '@/dock/constants';

import DocumentListMenu from '../DocumentListMenu';
import InteractionControl from '../InteractionControl';
import ProseFontControl from '../ProseFontControl';

import type { DocumentActionsProps } from './types';

import styles from './index.scss';

/** 与同排图标同一档：15px 图标、sm 按钮 */
const ICON_SIZE = 15;
const ICON_STROKE = 1.9;

/**
 * 这排按钮都在预览弹窗的 header 里，就近弹层统一抬到 `DOCK_POPOVER_Z_INDEX`：
 * 程序坞恢复出来的窗口层次比普通弹窗高（1000），弹层走门户、默认那一档会被窗口压住。
 */
const POPOVER_Z_INDEX = DOCK_POPOVER_Z_INDEX;

const DocumentActions = ({
  airdrop,
  anchorBehavior,
  anchorScope,
  detailsBehavior,
  detailsScope,
  documents,
  filter,
  fontScale,
  hasAnchorLinks,
  hasDetailBlocks,
  highlightNavigation,
  loading,
  onAnchorBehaviorChange,
  onAnchorScopeChange,
  onDetailsBehaviorChange,
  onDetailsScopeChange,
  onPanelChange,
  onRefresh,
  panel,
  refreshing,
  relativePath,
}: DocumentActionsProps) => (
  <div className={styles.actions}>
    {/* Markdown 文件列表：打开这篇的那个页面里的这几篇，点一条就地换篇 */}
    {documents && documents.items.length > 0 ? (
      <DocumentListMenu
        activeId={documents.activeId}
        items={documents.items}
        onChangeOpened={(next) => onPanelChange(next ? 'list' : null)}
        onSelect={documents.onSelect}
        opened={panel === 'list'}
        zIndex={POPOVER_Z_INDEX}
      />
    ) : null}
    {/* 复制相对路径：路径由调用方给，只在预览态出现 */}
    {relativePath ? (
      <CopyIconButton
        iconSize={ICON_SIZE}
        label="复制相对路径（C）"
        size="sm"
        text={relativePath}
      />
    ) : null}
    {/* 隔空投送这一篇：本地文件才有那一份可投的；目标由调用方给，组件不认识仓库 */}
    {airdrop && !loading ? (
      <AirDropButton
        iconSize={ICON_SIZE}
        label="隔空投送这篇文档"
        targets={[airdrop]}
      />
    ) : null}
    {/* 筛选正文：图标按钮 + 就近弹层，筛什么由调用方给；加载中没有正文可筛 */}
    {filter && !loading ? (
      <FilterButton
        active={filter.active}
        label="筛选正文"
        onChange={(next) => onPanelChange(next ? 'filter' : null)}
        opened={panel === 'filter'}
        shortcut="S"
        zIndex={POPOVER_Z_INDEX}
      >
        {filter.render({
          close: () => onPanelChange(null),
          navigation: highlightNavigation,
        })}
      </FilterButton>
    ) : null}
    {/* 正文字号：调的是阅读偏好（跨篇记住） */}
    {loading ? null : (
      <ProseFontControl
        onChange={(next) => onPanelChange(next ? 'font' : null)}
        opened={panel === 'font'}
        scale={fontScale}
        shortcut="A"
        zIndex={POPOVER_Z_INDEX}
      />
    )}
    {/*
       * 文档内交互方式：链接与折叠块各一组，值都是跨篇记住的阅读偏好。
       * 文档里两类都没有就不出这个按钮——没有可点的东西，设置也无从验证
       */}
    {(hasAnchorLinks || hasDetailBlocks) && !loading ? (
      <InteractionControl
        anchorBehavior={anchorBehavior}
        anchorScope={anchorScope}
        detailsBehavior={detailsBehavior}
        detailsScope={detailsScope}
        hasAnchorLinks={hasAnchorLinks}
        hasDetailBlocks={hasDetailBlocks}
        onAnchorBehaviorChange={onAnchorBehaviorChange}
        onAnchorScopeChange={onAnchorScopeChange}
        onChange={(next) => onPanelChange(next ? 'interaction' : null)}
        onDetailsBehaviorChange={onDetailsBehaviorChange}
        onDetailsScopeChange={onDetailsScopeChange}
        opened={panel === 'interaction'}
        zIndex={POPOVER_Z_INDEX}
      />
    ) : null}
    {/* 刷新正文：正文从盘里读时才有效，编辑中刷了只会把草稿盖掉 */}
    {onRefresh ? (
      <FreeIconAction
        label="刷新预览内容"
        loading={refreshing}
        onClick={onRefresh}
        tooltipLabel="刷新预览内容（R）"
      >
        <IconRefresh size={ICON_SIZE} stroke={ICON_STROKE} />
      </FreeIconAction>
    ) : null}
  </div>
);

export default DocumentActions;
