/**
 * 子区域预览：把正文里的一段内容单独开窗阅读（同文档锚点指向的一节 / 折叠块里的正文）。
 *
 * 弹窗外壳统一走 `@/components/modals/FreeModal`：翻页 / 计数 / 标题 / 字号 / 全屏 / 关闭
 * 都由外壳排布，这里只给标题、字号控件与正文；框体高度与全屏铺满档跟随外壳默认口径，
 * 与主预览一致。正文排版复用主预览的样式模块。
 *
 * **「哪些段是一组」归调用方**：这里只收 `sections` 与 `peers`（能前后切到的下标），
 * 同文档锚点按 `all` / `section` 口径分组、折叠块按全文顺序分组，都是文档语义，
 * 组件不猜。翻页首尾**贯穿**——最后一页的「下一个」回到第一页、第一页的「上一个」
 * 跳到最末一页，所以两侧按钮不会因为「到头」而置灰；只有一页可切时两侧都不可点。
 * 下标越界（换篇后正文变短）时当作关着。
 *
 * **聚焦勾选框**（`sectionFocus`，如「只看错题」）也是调用方给的：这里只画勾选框，
 * 勾上后把这一段正文按它的 `apply` 裁一遍（目录跟着重算），要不要出现在这一段由 `available` 定。
 * 勾选态按入口记在这一层的偏好里，换块、关掉重开都沿用。
 *
 * 快捷键分两层：翻页（`[` / ← 上一段、`]` / → 下一段）、`F` 全屏、空格 / Esc 关窗由
 * `FreeModal` 统一接管；字号 `A` 与刷新 `R` 走与主预览同一份 `useHeaderActionShortcuts`
 * （这一层只挂这两个能力）。主预览在这一层开着的这段时间把整套键收掉（`shortcutsEnabled={false}`），
 * 所以两组键不会打架。
 *
 * **刷新刷的是这一段所属的整篇笔记**：这一段只是整篇里的一块，没有自己的正文可取；
 * 调用方重取整篇并回灌 `sections`，这一段按区块 key 找回自己（区块没了就收起这一层）。
 *
 * **文件列表复用主预览的 `documents`**：固定操作组同一颗列表按钮（`L` 开合），点一条换篇
 * 仍落到底层那篇；主预览没传列表时这一层也不出现。
 */

import { useCallback, useRef, useState } from 'react';
import type { CSSProperties, MouseEvent } from 'react';
import { Text } from '@mantine/core';
import { IconRefresh } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import FilterButton from '@/components/buttons/FilterButton';
import GroupDivider from '@/components/buttons/GroupDivider';
import FreeChoice from '@/components/fields/FreeChoice';
import FreeMarkdown from '@/components/file-preview/FreeMarkdown';
import FreeModal from '@/components/modals/FreeModal';
import PreviewSwitch from '@/components/panels/PreviewSwitch';
import { useSlideDirection } from '@/components/panels/PreviewSwitch/hooks/useSlideDirection';
import { useModalFullscreen } from '@/components/modals/FreeModal/hooks/useModalFullscreen';
import { DOCK_POPOVER_Z_INDEX } from '@/dock/constants';
import { cx } from '@/utils/cx';

import type {
  MarkdownPreviewDocuments,
  PreviewPanel,
  SectionPreviewProps,
} from '../types';
import type { MarkdownPreviewFilter } from '../types/filter';
import DocumentListEntry from '../DocumentListEntry';
import OutlineNav from '../OutlineNav';
import { PROSE_COMPONENTS } from '../utils/prose-components';
import ProseFontControl from '../ProseFontControl';
import RefreshMask from '../RefreshMask';
import { sectionPreviewStorageKey } from '../constants';
import { useActiveHeadingIndex } from '../hooks/useActiveHeadingIndex';
import { useDocumentScrollMemory } from '../hooks/useDocumentScrollMemory';
import { useHeaderActionShortcuts } from '../hooks/useHeaderActionShortcuts';
import { useKeywordHighlight } from '../hooks/useKeywordHighlight';
import { useProseFontScale } from '../hooks/useProseFontScale';
import { useRefreshPreview } from '../hooks/useRefreshPreview';
import {
  getClickedAnchor,
  getClickedNoteTarget,
  scrollToAnchor,
  scrollToHeading,
} from '../utils/prose-navigation';
import { sectionHeading } from '../utils/section-heading';

import { useSectionFocusBody } from './hooks/useSectionFocusBody';

import previewStyles from '../index.scss';

/** 两个入口各记一套阅读偏好：锚点预览与折叠块预览互不影响 */
const SectionPreview = ({
  backHint,
  dock,
  dockId,
  dockOrigin = 'page',
  documents,
  keywordFilter,
  nextLabel = '下一个区块',
  onBack,
  onClose,
  onIndexChange,
  onOpenNote,
  onRefresh,
  memoryScope,
  peers,
  previousLabel = '上一个区块',
  sections,
  index,
  sectionFocus,
  storageScope,
  variant,
  zIndex,
}: SectionPreviewProps) => {
  /* 挂在坞窗里（恢复窗本体，或坞窗内点开的二层预览）：header 就近弹层抬到 1020，不被所属坞窗压住 */
  const inDockWindow = dockOrigin === 'dock' || zIndex !== undefined;
  const popoverZIndex = inDockWindow ? DOCK_POPOVER_Z_INDEX : undefined;
  const section =
    index !== null && index < sections.length ? sections[index] : null;
  /** 这一段自己的阅读位置键：同一篇的各区块各记一套，换块 / 重开不互相串 */
  const memoryKey = section === null ? '' : `${memoryScope}:${variant}:${section.key}`;
  /** 当前这段在这条可切换列表里的位置；-1 表示没对上，按关着处理 */
  const cursor = index === null ? -1 : peers.indexOf(index);
  /** 能不能换到别的一段：只有一段时前后都是它自己，给了也没意义 */
  const canSwitch = cursor >= 0 && peers.length > 1;
  /** 贯穿取邻：下标回绕一圈，首尾相接（这里不用取模的负值写法，读起来更直白） */
  const previous = canSwitch
    ? peers[cursor === 0 ? peers.length - 1 : cursor - 1]
    : null;
  const next = canSwitch
    ? peers[cursor === peers.length - 1 ? 0 : cursor + 1]
    : null;
  const [slideDirection, stepWithDirection] = useSlideDirection();

  /**
   * header 就近弹层：这一层只挂文件列表一颗；同一时刻只开一块。
   * 字号面板归 `ProseFontControl` 自己持有，与列表面板互斥靠 `panel` 口径复用。
   */
  const [panel, setPanel] = useState<PreviewPanel | null>(null);
  const listDocuments: MarkdownPreviewDocuments | undefined =
    documents !== undefined && documents.items.length > 0 ? documents : undefined;
  /** 关键词检索槽：只接主预览 `filter` 的关键词一半，整篇裁剪 `apply` 不下沉 */
  const keywordFilterSlot: MarkdownPreviewFilter | undefined = keywordFilter;
  const listToggle =
    listDocuments !== undefined
      ? { onToggle: () => setPanel(panel === 'list' ? null : 'list') }
      : undefined;
  const panelOpen = panel === 'list' || panel === 'filter';

  /**
   * 字号 / 目录收起是「怎么看」的偏好，按入口各记一套；
   * 全屏不记——每次打开都固定从普通尺寸开始，这一次点开只属于这一次。
   * 程序坞恢复窗（`dockOrigin: 'dock'`）的全屏改走这一扇窗的会话态，换一段也照样铺满。
   */
  const storageKey = sectionPreviewStorageKey(storageScope, variant);
  const { fullscreen, toggle } = useModalFullscreen({
    defaultActive: false,
    opened: section !== null,
    session: dockOrigin === 'dock',
  });
  const proseFont = useProseFontScale(storageKey);
  const proseStyle = { '--prose-extra': `${proseFont.offset}px` } as CSSProperties;
  /**
   * header 的聚焦勾选框（如「只看错题」）：勾选态记在这一层的偏好里，
   * 勾上后正文与目录都按调用方的口径裁一遍——这一层只读，不涉及写回。
   */
  const focus = useSectionFocusBody({ focus: sectionFocus, section, storageKey });

  const bodyRef = useRef<HTMLElement | null>(null);
  /** 正文节点同时存一份 state：节点挂载 / 卸载时让依赖它的 effect 重建 */
  const [bodyElement, setBodyElement] = useState<HTMLElement | null>(null);
  /**
   * 字号弹层：记着它是「为哪一段」打开的，换段之后自然算作收起——
   * 用记录归属的派生状态，而不是在 effect 里 setState（那会多渲染一轮）。
   */
  const [fontPanel, setFontPanel] = useState({ key: '', opened: false });

  /**
   * header 标题：区块标题 + 它所处的那一节（上一级标题），
   * 如「本轮习题 · 2026-11-15 12:05 · 复习」——同一篇里好几轮复习时靠它分清这一段是哪一轮的。
   * 折叠块的 `parentTitle` 是空串，只显示 summary 那句话。
   */
  const heading = section ? sectionHeading(section) : '';

  /** 面板说的永远是「当前这一段」的字号：换段后按归属算作收起 */
  const fontOpened =
    section !== null && fontPanel.key === section.key && fontPanel.opened;

  /** 开合字号面板：换段之后自然算作收起 */
  const setFontOpened = (open: boolean) => {
    setFontPanel({ key: section ? section.key : '', opened: open });

    if (open) {
      setPanel(null);
    }
  };

  /** 开合列表弹层；字号面板开着时先收掉它（与主预览同一时刻只开一块） */
  const setListOpened = (open: boolean) => {
    setPanel(open ? 'list' : null);

    if (open) {
      setFontPanel({ key: '', opened: false });
    }
  };

  /** 开合筛选（关键词）弹层；字号面板开着时先收掉它（同一时刻只开一块） */
  const setFilterOpened = (open: boolean) => {
    setPanel(open ? 'filter' : null);

    if (open) {
      setFontPanel({ key: '', opened: false });
    }
  };

  /** 快捷键开合筛选面板：已开就收起，否则打开（与点筛选按钮同一条路） */
  const toggleFilterPanel = useCallback(() => {
    setPanel((current) => (current === 'filter' ? null : 'filter'));
  }, []);

  /** 快捷键开合字号面板：已开就收起，否则打开（与点字号按钮同一条路） */
  const toggleFontPanel = useCallback(() => {
    setFontPanel((current) => ({
      key: section ? section.key : '',
      opened:
        section !== null && !(current.key === section.key && current.opened),
    }));
  }, [section]);

  /** 滚动正文时跟踪当前小节，供这一段自己的目录高亮 */
  const activeIndex = useActiveHeadingIndex({
    container: bodyElement,
    enabled: section !== null,
    headings: focus.headings,
  });

  /**
   * 关键词命中高亮：只在这一段自己的正文节点上打标，命中导航也只在这段里前后跳。
   * 主预览的整篇裁剪 `apply` 不在这里用——`focus.markdown` 已经是这一段该显示的正文。
   */
  const highlightNavigation = useKeywordHighlight(
    bodyElement,
    keywordFilterSlot?.keyword ?? '',
    focus.markdown,
    section !== null && keywordFilterSlot !== undefined,
  );

  /** 正文就位上报：段落解析出来后再解除宿主开窗动画等待；页面弹窗不传回调 */

  /**
   * 阅读位置记忆：这一段读到哪儿记在 localStorage 里（键是记忆域 + 区块 key；一天没更新即失效）。
   * 换块落到那一块自己的位置、没记过才回顶部；关窗 / 收进程序坞 / 换页 / 刷新后再打开同一块都继续。
   */
  useDocumentScrollMemory({
    container: bodyElement,
    dockWindow: inDockWindow,
    enabled: section !== null,
    memoryKey,
    opened: section !== null,
  });

  /**
   * 刷新按钮：这一段自己没有正文可刷——它只是整篇里的一块，刷的是**它所属的那篇笔记**。
   * 调用方重取整篇后回灌，这一段由 `sections` 重新解析出来（按区块 key 找回自己）。
   * loading 与成败提示与主预览同一套 hook（同一个固定通知 id，连按不叠一屏）。
   */
  const { refresh, refreshing } = useRefreshPreview(onRefresh);

  /**
   * 字号 `A` 与刷新 `R`：与主预览同一套键位。筛选 / 复制这些能力这一层没有，
   * hook 按回调可选挂接，不传的按键不动作；翻篇与 `F` 全屏归外壳 `FreeModal`。
   */
  useHeaderActionShortcuts({
    enabled: section !== null,
    onRefresh: onRefresh ? refresh : null,
    onToggleFilter: keywordFilterSlot !== undefined ? toggleFilterPanel : null,
    onToggleFont: toggleFontPanel,
  });

  /**
   * 正文节点的 callback ref：ref 对象给需要即时读取的地方用，
   * state 负责在节点挂载 / 卸载时触发依赖它的 effect 重建。
   * 必须是稳定引用——每次渲染换一个新函数会让 React 反复卸载 / 重挂这个 ref。
   */
  const attachBody = useCallback((node: HTMLElement | null) => {
    bodyRef.current = node;
    setBodyElement(node);
  }, []);

  /**
   * 这一层里的同文档锚点：只在这一段内部跳，不再往下开第三层弹窗。
   * 拦下来是必需的——否则点一下会把地址栏改成 `#…`。
   *
   * 这一段里的折叠块不归这里管：它们按浏览器默认行为原地展开，
   * 同一份点击里不会再叠一层预览。
   */
  const handleClick = (event: MouseEvent<HTMLElement>) => {
    const noteTarget = getClickedNoteTarget(event.target);

    if (noteTarget !== null) {
      event.preventDefault();
      onOpenNote?.(noteTarget);

      return;
    }

    const anchor = getClickedAnchor(event.target);

    if (!anchor) {
      return;
    }

    event.preventDefault();
    scrollToAnchor(bodyRef.current, anchor);
  };

  /**
   * 切换的 `[` / `]` 与 ← / → 不在这里监听：`FreeModal` 按 `nav` 统一接管，
   * 关了自然就把按键还给底下的翻篇。
   */

  return (
    <FreeModal
      back={{ hint: backHint, label: '返回整篇预览', onClick: onBack }}
      closeLabel="关闭区块预览"
      /* 字号面板开着时 Esc 只收面板，不连这一层预览一起关（与主预览同一口径） */
      closeOnEscape={!fontOpened && !panelOpen}
      dock={dock}
      fullscreen={{ active: fullscreen, onToggle: toggle }}
      headerActions={
        <>
          {/* 聚焦勾选框（如「只看错题」）：这一段不适用时整颗不出现，不露一个勾了也不变的开关。
              它随「这一段」变，字号 / 刷新每段都有——两段之间画一条竖线（与主预览的文档段同档线色） */}
          {focus.visible ? (
            <>
              <FreeChoice
                checked={focus.checked}
                control="checkbox"
                hint={sectionFocus?.hint}
                label={sectionFocus?.label ?? ''}
                onChange={focus.setChecked}
              />
              <GroupDivider />
            </>
          ) : null}
          <ProseFontControl
            onChange={setFontOpened}
            opened={fontOpened}
            scale={proseFont}
            shortcut="A"
            zIndex={popoverZIndex}
          />
          {/* 关键词检索：复用主预览筛选槽的关键词一半，面板与命中导航只作用于这一段正文 */}
          {keywordFilterSlot !== undefined ? (
            <FilterButton
              active={keywordFilterSlot.active}
              label="筛选这一段"
              onChange={setFilterOpened}
              opened={panel === 'filter'}
              shortcut="S"
              zIndex={popoverZIndex}
            >
              {keywordFilterSlot.render({
                close: () => setFilterOpened(false),
                navigation: highlightNavigation,
              })}
            </FilterButton>
          ) : null}
          {/* 刷新的是这一段所属的整篇笔记（排在字号之后，与主预览阅读段的次序一致） */}
          {onRefresh ? (
            <FreeIconAction
              label="刷新所属笔记内容"
              loading={refreshing}
              onClick={refresh}
              tooltipLabel="刷新所属笔记内容（R）"
            >
              <IconRefresh size={15} stroke={1.9} />
            </FreeIconAction>
          ) : null}
        </>
      }
      headerFixedLeading={
        listDocuments !== undefined ? (
          <DocumentListEntry
            documents={listDocuments}
            onPanelChange={(next) => setListOpened(next !== null)}
            panel={panel}
          />
        ) : undefined
      }
      listToggle={listToggle}
      nav={
        cursor < 0
          ? undefined
          : {
              index: cursor + 1,
              nextLabel,
              onNext:
                next === null
                  ? null
                  : () => stepWithDirection('next', () => onIndexChange(next)),
              onPrevious:
                previous === null
                  ? null
                  : () =>
                      stepWithDirection('prev', () => onIndexChange(previous)),
              previousLabel,
              total: peers.length,
            }
      }
      onClose={onClose}
      opened={section !== null}
      surfaceId={dockOrigin === 'dock' ? dockId : undefined}
      title={heading}
      zIndex={zIndex}
    >
      {/* 刷新所属整篇期间：盖住这一整扇，这一段的正文留在下面不撤 */}
      <RefreshMask visible={refreshing} />
      {/* 工作区与主预览同一套：左侧目录占一列、右侧正文各自滚动 */}
      <div className={previewStyles.workspace}>
        <OutlineNav
          activeIndex={activeIndex}
          disabled={section === null}
          forceVisible={focus.filtering && focus.headings.length > 0}
          fullscreen={fullscreen}
          headings={focus.headings}
          onSelect={(headingIndex) => scrollToHeading(bodyRef.current, headingIndex)}
          storageKey={storageKey}
        />
        <PreviewSwitch
          className={previewStyles.pane}
          direction={slideDirection}
          enabled={section !== null}
          switchKey={String(cursor)}
        >
          {/* 聚焦筛完一条不剩：明确说一句，不留一块空白让人以为这一段是空的 */}
          {focus.emptyHint !== null ? (
            <div className={previewStyles.filterEmpty}>
              <Text c="dimmed" size="sm">
                {focus.emptyHint}
              </Text>
            </div>
          ) : null}
          {section !== null && focus.emptyHint === null ? (
            <article
              className={cx(
                previewStyles.prose,
                fullscreen && previewStyles.proseFullscreen,
              )}
              onClick={handleClick}
              ref={attachBody}
              style={proseStyle}
            >
              <FreeMarkdown components={PROSE_COMPONENTS} markdown={focus.markdown} />
            </article>
          ) : null}
        </PreviewSwitch>
      </div>
    </FreeModal>
  );
};

export default SectionPreview;
