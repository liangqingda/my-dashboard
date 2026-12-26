/**
 * 预览弹窗 header 的第一组操作，按「随文档变 / 每扇都有」分两段：
 * - 文档段：Markdown 文件列表 / 复制相对路径 / 文档内交互方式（同文档锚点 + 折叠块）——
 *   这几颗取决于这一篇是什么、能点什么，换一篇就可能不在；
 * - 阅读段：筛选正文 / 正文字号 / 刷新正文——每扇 Markdown 预览都有（加载中只剩刷新），
 *   讲的是「怎么看这篇正文」，与文档段之间画一条竖线。
 *
 * 只管排布与出现条件；每个按钮自己带弹层与状态。编辑与删除另成一组，不在这一组里
 * （弹窗的 `headerSecondary` + `headerTail`，两组之间由外壳画一条竖线）。
 */

import { IconRefresh } from '@tabler/icons-react';

import CopyIconButton from '@/components/buttons/CopyIconButton';
import FilterButton from '@/components/buttons/FilterButton';
import FreeIconAction from '@/components/buttons/FreeIconAction';
import GroupDivider from '@/components/buttons/GroupDivider';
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
  anchorBehavior,
  anchorScope,
  detailsBehavior,
  detailsScope,
  documentTail,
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
}: DocumentActionsProps) => {
  /** 文档段有没有内容：三段出现条件是各自的，空着就别画那条组间竖线 */
  const hasDocumentActions =
    Boolean(documentTail) ||
    (documents !== undefined && documents.items.length > 0) ||
    Boolean(relativePath) ||
    ((hasAnchorLinks || hasDetailBlocks) && !loading);
  /** 阅读段在每扇窗都有：加载中筛选与字号跟着收掉，刷新那颗还在（它自己转圈） */
  const hasReadingActions = !loading || onRefresh !== null;

  /* 两段都空（没有列表 / 路径 / 交互、又在加载中且没给刷新）就整块不渲染，免得留两个空槽 */
  if (!hasDocumentActions && !hasReadingActions) {
    return null;
  }

  return (
    <>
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
        {/* 文档段末尾的附加操作（归档）：由调用方给节点，排布归这里 */}
        {documentTail}
      </div>
      {/* 文档段与阅读段之间一条竖线：上一段随文档变，下一段每扇窗都有 */}
      {hasDocumentActions && hasReadingActions ? <GroupDivider /> : null}
      <div className={styles.actions}>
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
    </>
  );
};

export default DocumentActions;
