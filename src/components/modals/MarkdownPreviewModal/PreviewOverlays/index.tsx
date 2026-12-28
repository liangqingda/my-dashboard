/**
 * 预览上面的两层浮窗：删除确认与子区域预览。
 *
 * 都开在主预览之上、各自只收自己那一层——取消删除不关预览，Esc 关子区域预览时
 * 底下这一篇同样留着。主预览只负责把状态交给这里，不参与它们的排版。
 *
 * 子区域预览有两个入口，共用同一层弹窗（`SectionPreview`），但阅读偏好（全屏 / 字号 / 目录收起）
 * 各记一套（`variant` 决定存进哪套命名空间）：
 * - 同文档锚点指向的一节：能前后切到哪几节按 `all` / `section` 口径算；
 * - 折叠块里的正文：能前后切到全文所有折叠块。
 * 两份的当前下标互不相干，同一时刻只会开着一个（上层盖住主预览时点不到正文）。
 *
 * 子预览可单独收进程序坞：快照只留区块定位，后备路径按笔记名取回整篇再解析定位。
 */

import type { FreeModalDock } from '@/components/modals/FreeModal/types';
import { DOCK_NESTED_MODAL_Z_INDEX } from '@/dock/constants';

import { sectionReadMemoryScope } from '../constants';
import DeleteConfirm from '../DeleteConfirm';
import SectionPreview from '../SectionPreview';
import { sectionHeading } from '../utils/section-heading';
import { listAnchorBlockPeers } from '../utils/anchor-blocks';
import { listDetailBlockPeers } from '../utils/details-blocks';

import type { PreviewOverlaysProps } from './types';

const PreviewOverlays = ({
  anchorBlock,
  anchorBlocks,
  anchorScope,
  detailBlock,
  detailBlocks,
  detailsScope,
  dockable,
  dockOrigin = 'page',
  documents,
  keywordFilter,
  nestedIn,
  onOpenNote,
  onRefresh,
  remove,
  relativePath,
  removal,
  sectionFocus,
  storageScope,
  title,
}: PreviewOverlaysProps) => {
  /* 父窗是坞窗时，子预览压过它（1000）；页面弹窗之间仍按挂载顺序叠放 */
  const nestedModalZIndex =
    dockOrigin === 'dock' ? DOCK_NESTED_MODAL_Z_INDEX : undefined;
  /** 当前打开的那一节锚点区块；关着时为 null */
  const anchorSection =
    anchorBlock.index === null ? null : anchorBlocks[anchorBlock.index];
  /** 按当前口径能前后切到的那些节 */
  const anchorPeers = anchorSection
    ? listAnchorBlockPeers(anchorBlocks, anchorSection.anchor, anchorScope)
    : [];
  /** 当前打开的那一块折叠块；关着时为 null */
  const detailSection =
    detailBlock.index === null ? null : detailBlocks[detailBlock.index];
  /** 按「全文 / 同一小节」口径算能切到的那几块折叠块 */
  const detailPeers = listDetailBlockPeers(
    detailBlocks,
    detailBlock.index,
    detailsScope,
  );

  const anchorDock: FreeModalDock | undefined =
    dockable && anchorSection
      ? {
          id: `markdown-section:anchor:${storageScope}:${title}:${anchorSection.anchor}`,
          kind: 'markdown-section',
          nestedIn,
          origin: 'page',
          snapshot: {
            noteTitle: title,
            ...(relativePath === undefined ? {} : { relativePath }),
            storageScope,
            variant: 'anchor',
            blockKey: anchorSection.anchor,
            scope: anchorScope,
            sectionTitle: sectionHeading(anchorSection),
          },
          title: sectionHeading(anchorSection),
        }
      : undefined;

  const detailDock: FreeModalDock | undefined =
    dockable && detailSection
      ? {
          id: `markdown-section:details:${storageScope}:${title}:${detailSection.key}`,
          kind: 'markdown-section',
          nestedIn,
          origin: 'page',
          snapshot: {
            noteTitle: title,
            ...(relativePath === undefined ? {} : { relativePath }),
            storageScope,
            variant: 'details',
            blockKey: detailSection.key,
            scope: detailsScope,
            sectionTitle: sectionHeading(detailSection),
          },
          title: sectionHeading(detailSection),
        }
      : undefined;

  return (
    <>
      {/* 删除确认层：开在主预览上面；取消只收这一层，确认后删除动作由调用方执行 */}
      <DeleteConfirm
        checkedKeys={removal.checkedKeys}
        choices={remove?.choices}
        description={remove?.description ?? ''}
        loading={removal.removing}
        onCancel={removal.cancel}
        onCheckedKeysChange={removal.setCheckedKeys}
        onConfirm={removal.confirm}
        opened={removal.confirming}
        title={title}
      />

      {/* 子区域预览：开在主预览上面，只看一段内容；Esc 只关它，底下这一篇留着 */}
      <SectionPreview
        dock={anchorDock}
        dockOrigin={dockOrigin}
        documents={documents}
        index={anchorBlock.index}
        keywordFilter={keywordFilter}
        memoryScope={sectionReadMemoryScope(storageScope, title)}
        nextLabel="下一个锚点区块"
        onClose={anchorBlock.close}
        onIndexChange={anchorBlock.setIndex}
        onOpenNote={onOpenNote}
        onRefresh={onRefresh}
        peers={anchorPeers}
        previousLabel="上一个锚点区块"
        sectionFocus={sectionFocus}
        sections={anchorBlocks}
        storageScope={storageScope}
        variant="anchor"
        zIndex={nestedModalZIndex}
      />

      {/* 折叠块预览：summary 点出来的那一段，样式 / 键位与上一份同一套，阅读偏好各记一套 */}
      <SectionPreview
        dock={detailDock}
        dockOrigin={dockOrigin}
        documents={documents}
        index={detailBlock.index}
        keywordFilter={keywordFilter}
        memoryScope={sectionReadMemoryScope(storageScope, title)}
        nextLabel="下一个折叠块"
        onClose={detailBlock.close}
        onIndexChange={detailBlock.setIndex}
        onOpenNote={onOpenNote}
        onRefresh={onRefresh}
        peers={detailPeers}
        previousLabel="上一个折叠块"
        sectionFocus={sectionFocus}
        sections={detailBlocks}
        storageScope={storageScope}
        variant="details"
        zIndex={nestedModalZIndex}
      />
    </>
  );
};

export default PreviewOverlays;
