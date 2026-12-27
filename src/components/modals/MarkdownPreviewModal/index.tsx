/**
 * Markdown 预览弹窗（公共组件）。
 *
 * 全站所有 Markdown 弹窗预览都用它，别处不再各自拼 Modal 与渲染器：文档排版、翻篇、
 * 左侧标题目录、header 那排图标操作（文件列表归固定组，复制路径 / 归档 / 筛选 / 文档内交互 /
 * 字号 / 刷新在业务组，全屏 / 删除另算）与编辑流程都在这里统一。组件只做组装：
 * - 弹窗外壳与键位 → `@/components/modals/FreeModal`
 * - header 两组操作 → `DocumentActions` / `HeaderActions`
 * - 正文工作区（目录 + 阅读 / 编辑区）→ `PreviewWorkspace`
 * - 正文里的链接与折叠块 → `hooks/useDocumentInteractions` + `SectionPreview`
 * - 字号 / 编辑态 / 刷新 / 删除 / header 快捷键 → 各自的 hook
 *
 * 同文档锚点与折叠块都能「原地处理 / 弹窗预览」，偏好由 header 那个交互图标弹层切换并跨篇记住。
 * 编辑与保存流程归这一层；具体怎么编辑由调用方通过 `Editor` 插槽传入。
 */

import { useState } from 'react';
import { IconTrash } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import PreviewAirDrop from '@/components/buttons/PreviewAirDrop';
import FreeChoice from '@/components/fields/FreeChoice';
import ConfirmModal from '@/components/modals/ConfirmModal';
import FreeModal, { useDockWindowFromIcon } from '@/components/modals/FreeModal';
import type { FreeModalDock } from '@/components/modals/FreeModal/types';
import { useModalFullscreen } from '@/components/modals/FreeModal/hooks/useModalFullscreen';
import { markdownDockDraft, markdownDockId } from '@/dock/utils/dock-content';
import { useSlideDirection } from '@/components/panels/PreviewSwitch/hooks/useSlideDirection';
import { useSettings } from '@/settings/hooks/useSettings';

import type { MarkdownPreviewModalProps, PreviewPanel } from './types';
import DocumentActions from './DocumentActions';
import DocumentListEntry from './DocumentListEntry';
import PreviewHeaderActions from './HeaderActions';
import PreviewOverlays from './PreviewOverlays';
import PreviewWorkspace from './PreviewWorkspace';
import RefreshMask from './RefreshMask';
import { mainPreviewStorageKey } from './constants';
import { useCloseRequest } from './hooks/useCloseRequest';
import { useDocumentInteractions } from './hooks/useDocumentInteractions';
import { useDockPreviewActions } from './hooks/useDockPreviewActions';
import { useDockListDocuments } from './hooks/useDockListDocuments';
import { useNoteEditing } from './hooks/useNoteEditing';
import { usePreviewHeaderActions } from './hooks/usePreviewHeaderActions';
import { useProseFontScale } from './hooks/useProseFontScale';
import { useRefreshPreview } from './hooks/useRefreshPreview';
import { useRemoveRequest } from './hooks/useRemoveRequest';
import { withSideEffect } from './utils/with-side-effect';

export type {
  MarkdownFilterNavigation,
  MarkdownPreviewFilter,
} from './types/filter';

export type * from './types';

export { createNoteLink } from './utils/note-link';

const MarkdownPreviewModal = ({
  opened,
  title,
  markdown,
  loading = false,
  position,
  relativePath,
  trailKeys,
  airdrop,
  filter,
  documents,
  sectionFocus,
  onClose,
  onMinimize,
  onPrevious,
  onNext,
  onRefresh,
  onSave,
  Editor,
  remove,
  mastered,
  noteLink,
  reference,
  storageScope,
  dockable = true,
  dockOrigin = 'page',
  dockId,
  back,
  topLayer = false,
  zIndex,
}: MarkdownPreviewModalProps) => {
  /* header 就近弹层：同一时刻只开一块，换篇 / 刷新 / 进编辑 / 关窗时统一收起。 */
  const [panel, setPanel] = useState<PreviewPanel | null>(null);
  const [slideDirection, stepWithDirection] = useSlideDirection();

  /** 这一页的偏好命名空间：同一个弹窗挂在不同页面时各记各的（页面标识由调用方给） */
  const storageKey = mainPreviewStorageKey(storageScope);
  /** 点图标打开的坞窗口径：与视频预览同一份判据，页面点开接管的窗不算坞窗 */
  const dockWindow = useDockWindowFromIcon(dockOrigin);

  /** 全站设置里的「Markdown 打开即全屏」：页面弹窗与程序坞恢复窗都按它决定初始铺满 */
  const { markdownFullscreen } = useSettings().settings;
  /**
   * 全屏开关：页面弹窗与程序坞恢复窗都按全站设置决定每次打开是否铺满（手动改只属于这一次，
   * 不进存储）；程序坞窗改走这一扇窗的会话态，窗内换一篇也照样铺满。
   */
  const { fullscreen, toggle: toggleFullscreen } = useModalFullscreen({
    defaultActive: markdownFullscreen,
    opened,
    session: dockOrigin === 'dock',
  });
  /** 正文字号的用户偏移：跨篇、跨会话记住，叠在常规 / 全屏各自的默认字号上 */
  const proseFont = useProseFontScale(storageKey);
  /** 刷新按钮的 loading 与失败提示都在这个 hook 里 */
  const { refresh, refreshing } = useRefreshPreview(onRefresh);

  /* 删除先二次确认；确认层开着时 Esc 与焦点归它，失败只收确认层、正文留着。 */
  const removal = useRemoveRequest({ remove });

  const editing = useNoteEditing({
    documentTitle: title,
    hasEditor: Boolean(Editor),
    markdown,
    onSave,
  });

  /**
   * 关闭请求：编辑态（含草稿预览）不关，只提示先退出编辑，其余照常关。
   * 引用层（header 带返回、坞窗里临时看另一篇）的「关闭」是回到上一层：
   * 它不参与收录，走坞窗那一支会把被引用那篇收成新条目（见 `src/dock/README.md`）。
   * 编辑态的拦截照样在这一层，先退出编辑再返回。
   */
  const requestClose = useCloseRequest({
    blocking: editing.editing,
    onClose: back === undefined ? onClose : back.onClick ?? onClose,
    previewing: editing.previewing,
  });

  /** 编辑态里点了「预览」：正文换成草稿的渲染结果，编辑器还挂在原地 */
  const showingDraftPreview = editing.editing && editing.previewing;
  /** 正文区当前要渲染的内容：预览草稿时用草稿，其余用正文 */
  const renderedMarkdown =
    showingDraftPreview && editing.draft !== null ? editing.draft : markdown;

  const [bodyElement, setBodyElement] = useState<HTMLElement | null>(null);
  /** 正文里的两类交互（链接 / 折叠块）：内容、偏好、两层子预览与正文点击都收在这个 hook 里 */
  const interactions = useDocumentInteractions({
    beforeOpen: () => setPanel(null), bodyElement, filter, filtering: !editing.editing,
    markdown: renderedMarkdown, noteLink, storageKey,
  });

  /** 翻篇 / 刷新 / 进编辑 / 关弹窗前先收起浮层：它们说的都是「当前这一篇」 */
  const closeOverlays = () => {
    setPanel(null);
    interactions.close();
  };

  const withPanelsClosed = (action: (() => void) | null | undefined) =>
    withSideEffect(closeOverlays, action);

  /** 翻篇回调顺带记下方向：换块舞台按这个播，不再按序号猜 */
  const stepNext = withPanelsClosed(onNext);
  const stepPrevious = withPanelsClosed(onPrevious);
  const goNext = stepNext
    ? () => stepWithDirection('next', stepNext)
    : null;
  const goPrevious = stepPrevious
    ? () => stepWithDirection('prev', stepPrevious)
    : null;

  /** header 弹层快捷键（`a` / `s` / `r`）与筛选面板的命中导航，键位口径收在 hook 里 */
  const header = usePreviewHeaderActions({
    blocked: interactions.subPreviewOpen || removal.confirming,
    editing: editing.editing,
    hasFilter: Boolean(filter),
    loading,
    opened,
    panel,
    refresh: onRefresh ? (withPanelsClosed(refresh) ?? null) : null,
    setPanel,
  });

  /** 进入编辑时清掉弹层与子区域预览：新的一轮不该还亮着上一轮的位置 */
  const startEditing = () => {
    closeOverlays();
    editing.startEditing();
  };

  /** 关闭请求包一层：先收掉弹层与子区域预览再走原流程（状态留着会在重开时自己冒出来） */
  const handleClose = () => {
    closeOverlays();
    requestClose();
  };

  /* 编辑态关不掉：关闭按钮不渲染，Esc / 点遮罩只提示，唯一出口是返回箭头。 */
  /** 编辑态（含草稿预览）收掉阅读类操作与全屏入口（铺满外观保留，见 `fullscreen.showToggle`） */
  const documentActionsVisible = !editing.editing;
  /*
   * 编辑与删除自成一组（组前一条竖线）：有落盘能力、正文也回来了才给「编辑」入口；
   * 没有这个入口又不在编辑态时，这组一个按钮都没有，整组不渲染——空壳会让那条竖线变成孤线。
   */
  const canEdit = Boolean(onSave) && !loading;
  const editActionsVisible = editing.editing || canEdit;

  /*
   * 程序坞描述：只收定位信息（标题 / 相对路径 / 页面标识），正文不进快照——
   * 恢复窗按笔记名从仓库重读，取不到时给一句「笔记已不在仓库里」。
   * 编辑 / 删除确认 / 未加载时不让收。
   */
  /*
   * 程序坞描述从挂载起就是同一个身份，不跟 loading 走：它一变，框体的坞窗标记与开合动画
   * 的归属就跟着翻一次，同一扇窗会被当成两扇、动画重播一遍（冷唤起那一下的闪）。
   * 加载中只是不许收起（恢复窗会重新取一次正文，此刻收起没有意义）。
   */
  const dockIdentity = markdownDockId(storageScope, relativePath ?? title);
  const dockDraft = dockable
    ? markdownDockDraft({ airdrop, relativePath, storageScope, title, trailKeys })
    : null;
  const dock: FreeModalDock | undefined =
    dockDraft === null
      ? undefined
      : {
          disabled: loading || editing.editing || removal.confirming,
          id: dockDraft.id,
          kind: 'markdown-preview',
          origin: dockOrigin,
          /* 引用层只是临时看另一篇：这一层不收坞，关闭即回到下面那篇 */
          ...(back === undefined ? {} : { reference: true }),
          /* 快照只在这里拼一次（`markdownDockDraft`）：列表行收坞与弹窗收坞是同一份 */
          snapshot: dockDraft.snapshot,
          surfaceId: dockOrigin === 'dock' ? dockId : undefined,
          title,
        };

  /** 点图标打开的坞窗：目录与计数读同一份坞条目；引用层 / 页面唤起回退内容列表。 */
  const { listDocuments, toggleListShortcut } = useDockListDocuments({ dock, documents, dockWindow, hasBack: back !== undefined, visible: documentActionsVisible, onToggleList: () => setPanel(panel === 'list' ? null : 'list') });

  useDockPreviewActions({
    Editor,
    airdrop,
    documents,
    filter,
    id: dockOrigin === 'page' && dockable ? dockIdentity : undefined,
    loading,
    markdown,
    mastered,
    noteLink,
    reference,
    onClose: handleClose,
    onNext,
    onPrevious,
    onRefresh,
    onSave,
    position,
    relativePath,
    remove,
    storageScope,
    title,
  });

  return (
    <>
      <FreeModal
        back={back}
        beforeMinimize={fullscreen ? toggleFullscreen : undefined}
        closeButton={!editing.editing}
        closeLabel="关闭预览"
        closeOnEscape={panel === null && !interactions.subPreviewOpen}
        /* 常规态框体顶到非全屏可用高度上限，与全局快捷命令窗同一档高；两列仍在框体内部各自滚 */
        contentStyle={{ height: '100%' }}
        copy={
          documentActionsVisible && relativePath
            ? { message: '相对路径已复制', text: relativePath }
            : undefined
        }
        dock={dock}
        fadeOnly={back !== undefined}
        fullscreen={{
          active: fullscreen,
          onToggle: toggleFullscreen,
          showToggle: documentActionsVisible,
        }}
        headerActions={
          documentActionsVisible ? (
            <>
              <DocumentActions
                anchorBehavior={interactions.anchorLink.behavior}
                anchorScope={interactions.anchorScope.scope}
                detailsBehavior={interactions.detailsBlock.behavior}
                detailsScope={interactions.detailsScope.scope}
                /* 归档排文档段末尾：讲的是「这一篇」的状态，不并进右边每扇窗都有的阅读段 */
                documentTail={
                  mastered !== undefined && !loading ? (
                    <FreeChoice
                      checked={mastered.checked}
                      control="checkbox"
                      disabled={mastered.disabled === true}
                      hint={mastered.hint}
                      label="归档"
                      onChange={() => mastered.onRequest()}
                    />
                  ) : undefined
                }
                filter={filter}
                fontScale={proseFont}
                hasAnchorLinks={interactions.anchorBlocks.length > 0}
                hasDetailBlocks={interactions.detailBlocks.length > 0}
                highlightNavigation={header.highlightNavigation}
                loading={loading}
                onAnchorBehaviorChange={interactions.anchorLink.setBehavior}
                onAnchorScopeChange={interactions.anchorScope.setScope}
                onDetailsBehaviorChange={interactions.detailsBlock.setBehavior}
                onDetailsScopeChange={interactions.detailsScope.setScope}
                onPanelChange={setPanel}
                onRefresh={onRefresh ? (withPanelsClosed(refresh) ?? null) : null}
                panel={panel}
                refreshing={refreshing}
                relativePath={relativePath}
              />
            </>
          ) : undefined
        }
        /* 文件列表归固定组（与全屏 / 收坞同组、排在它们左边）：图片预览的列表也在这里，三类预览入口一致 */
        headerFixedLeading={
          documentActionsVisible ? (
            <DocumentListEntry documents={listDocuments} onPanelChange={setPanel} panel={panel} />
          ) : undefined
        }
        /* 隔空投送归固定操作那一组（贴着收坞右边）：三颗都是「这扇窗往外走」，不占阅读操作那组 */
        headerFixedTail={
          documentActionsVisible && !loading && airdrop ? (
            <PreviewAirDrop target={airdrop} />
          ) : undefined
        }
        headerSecondary={
          editActionsVisible ? (
            <PreviewHeaderActions
              askDiscard={editing.askDiscard}
              canEdit={canEdit}
              editing={editing.editing}
              onCancelEdit={editing.requestExitEditing}
              onDiscard={editing.discardAndExitEditing}
              onKeepEditing={editing.keepEditing}
              onSaveEdit={editing.save}
              onStartEdit={startEditing}
              onStartPreview={editing.startPreview}
              onStopPreview={editing.stopPreview}
              previewing={editing.previewing}
              saveError={editing.saveError}
              saveNotice={editing.saveNotice}
              savedAt={editing.savedAt}
              saving={editing.saving}
            />
          ) : undefined
        }
        headerTail={
          documentActionsVisible && remove && !loading ? (
            <FreeIconAction
              label="删除这篇文档（Delete）"
              onClick={withPanelsClosed(removal.request) ?? undefined}
              tone="danger"
            >
              <IconTrash size={15} stroke={1.9} />
            </FreeIconAction>
          ) : undefined
        }
        listToggle={
          toggleListShortcut === undefined
            ? undefined
            : { onToggle: toggleListShortcut }
        }
        /*
         * 引用层（传了 `back`）只收返回按钮：翻篇箭头与计数属于底层列表，
         * 叠在父弹窗之上的这一层不跟内容列表走，这里再兜一道，调用方漏传也不会冒出切换组。
         */
        nav={
          back === undefined && position
            ? {
                disabled: editing.editing,
                index: position.index,
                nextLabel: '下一篇',
                onNext: goNext,
                onPrevious: goPrevious,
                previousLabel: '上一篇',
                shortcutHint: '[ / ← · ] / →',
                total: position.total,
              }
            : undefined
        }
        onClose={handleClose}
        onMinimize={onMinimize}
        onRequestDelete={
          documentActionsVisible &&
          remove !== undefined &&
          !loading &&
          panel === null
            ? (withPanelsClosed(removal.request) ?? null)
            : null
        }
        opened={opened}
        shortcutsEnabled={!loading && !interactions.subPreviewOpen}
        surfaceId={dockOrigin === 'dock' ? dockId : undefined}
        title={title}
        /*
         * 引用层（传了 `back`）叠在父弹窗之上：登记为最上层，父层的 Esc / 空格 / 快捷键与焦点陷阱让位，
         * 一次按键只收引用层；同时只做原地淡入淡出，不从打开点放大。
         */
        topLayer={topLayer || back !== undefined}
        trapFocus={!interactions.subPreviewOpen}
        zIndex={zIndex}
      >
        {/* 刷新中：盖住整扇弹窗，正文留在下面不撤（撤掉再铺回来会闪一屏） */}
        <RefreshMask visible={refreshing} />
        {/* 正文工作区：左侧目录 + 右侧阅读 / 编辑区；筛选 / 渲染 / 目录定位都归它 */}
        <PreviewWorkspace
          Editor={Editor}
          dockWindow={dockWindow}
          editing={editing}
          fade={back !== undefined || dockOrigin === 'dock'}
          filter={filter}
          fontOffset={proseFont.offset}
          fullscreen={fullscreen}
          loading={loading}
          markdown={renderedMarkdown}
          onBodyClick={interactions.handleBodyClick}
          onBodyElementChange={setBodyElement}
          onHighlightNavigation={header.setHighlightNavigation}
          opened={opened}
          scrollMemoryKey={dockIdentity}
          storageKey={storageKey}
          switchDirection={slideDirection}
          switchKey={dockIdentity}
        />
      </FreeModal>

      {/* 归档的二次确认：挪文件不可撤销，先问一句；文案与动作都由调用方给 */}
      {mastered ? (
        <ConfirmModal
          confirmLabel={mastered.dialog.confirmLabel}
          description={mastered.dialog.description}
          loading={mastered.mastering === true}
          onCancel={mastered.onCancel}
          onConfirm={mastered.onConfirm}
          opened={mastered.confirming}
          title={mastered.dialog.title}
        />
      ) : null}

      <PreviewOverlays
        anchorBlock={interactions.anchorBlock}
        anchorBlocks={interactions.anchorBlocks}
        anchorScope={interactions.anchorScope.scope}
        detailBlock={interactions.detailBlock}
        detailBlocks={interactions.detailBlocks}
        detailsScope={interactions.detailsScope.scope}
        dockOrigin={dockOrigin}
        dockable={dockable}
        documents={documents}
        nestedIn={dockable ? dockIdentity : undefined}
        onOpenNote={noteLink?.onOpen}
        /* 子区块层刷的是它所属的整篇笔记：这一份是「重取正文」本身，不带「先收子预览」 */
        onRefresh={onRefresh}
        relativePath={relativePath}
        removal={removal}
        remove={remove}
        sectionFocus={sectionFocus}
        storageScope={storageScope}
        title={title}
      />
    </>
  );
};

export default MarkdownPreviewModal;
