/**
 * 子区域预览的「聚焦」勾选框：勾选态、以及这一段被裁成什么样。
 *
 * 勾选态是这一层的阅读偏好——存在 `sectionPreviewStorageKey` 那个对象里（字段见 `constants.ts`），
 * 换块、关掉重开、刷新页面后都保持上次的样子；裁剪口径与「这一段出不出这个勾选框」都归调用方给的
 * `MarkdownPreviewSectionFocus`，本 hook 不认任何文档语义（不知道错题、习题是什么）。
 *
 * 裁剪只作用于这一段的「读」：目录按裁后的正文重算（屏上有什么、目录就有什么），其余骨架不动；
 * 没传聚焦槽、这一段不适用、或没勾上时，正文与目录都照原样用 `section` 里那份。
 */

import { useMemo } from 'react';

import { useStoredField } from '@/hooks/useStoredField';
import { extractMarkdownOutline } from '@/utils/markdown-outline';
import type { MarkdownOutlineHeading } from '@/utils/markdown-outline';
import { FLAG_FIELD_CODEC } from '@/utils/local-storage';

import type {
  MarkdownPreviewSection,
  MarkdownPreviewSectionFocus,
} from '../../types';
import { SECTION_FOCUS_FIELD } from '../../constants';

/** 被聚焦筛空时的默认提示：调用方没给 `emptyHint` 时用它 */
const DEFAULT_EMPTY_HINT = '这一段没有符合当前筛选条件的内容。';

/** 稳定的空标题列表：关着 / 没有正文时，目录不该因为一个新数组而重算 */
const NO_HEADINGS: MarkdownOutlineHeading[] = [];

/** 一段正文与它对应的目录：勾选时不筛时各自取哪一份 */
type FocusedBody = {
  /** 目录：勾上且不是空结果时按裁后的正文重算 */
  headings: MarkdownOutlineHeading[];
  /** 要交给渲染器的 Markdown */
  markdown: string;
  /** 筛完一条都不剩 */
  empty: boolean;
};

type UseSectionFocusBodyOptions = {
  /** 调用方给的聚焦槽；不传就没有勾选框 */
  focus?: MarkdownPreviewSectionFocus;
  /** 当前这一段；关着时为 null */
  section: MarkdownPreviewSection | null;
  /** 这一段自己的偏好命名空间（`<标识>:anchor-section-preview` 这类） */
  storageKey: string;
};

/** 聚焦勾选框的状态与这一段要渲染的正文 */
type SectionFocusBody = {
  /** 现在的勾选态 */
  checked: boolean;
  /** 勾选框可不可见：没传槽、或这一段不适用时为 false */
  visible: boolean;
  /** 换勾选态（写回存储） */
  setChecked: (checked: boolean) => void;
  /** 正在按聚焦口径裁剪正文：目录列据此保留（只剩一条标题也不整列消失） */
  filtering: boolean;
  /** 要渲染的 Markdown */
  markdown: string;
  /** 目录标题（与 `markdown` 同一份口径） */
  headings: MarkdownOutlineHeading[];
  /** 筛空时的那句提示；没筛空为 null */
  emptyHint: string | null;
};

/**
 * 管这一层的聚焦勾选框。
 *
 * @param params 聚焦槽、当前这一段与偏好命名空间
 * @returns 勾选态、勾选框可不可见，以及筛过 / 没筛过的正文与目录
 */
export const useSectionFocusBody = ({
  focus,
  section,
  storageKey,
}: UseSectionFocusBodyOptions): SectionFocusBody => {
  const [checked, setChecked] = useStoredField(
    storageKey,
    SECTION_FOCUS_FIELD,
    FLAG_FIELD_CODEC,
  );

  /**
   * 这一段适不适用这个勾选框：`available` 是纯判断（如「这一段里有题目块」），
   * 只在换段 / 换槽时重算——它要扫一遍这一段正文，不该每次渲染都扫。
   */
  const applicable = useMemo(
    () =>
      section !== null &&
      (focus === undefined ||
        focus.available === undefined ||
        focus.available(section)),
    [focus, section],
  );
  const visible = focus !== undefined && applicable;
  const filtering = visible && checked;

  const body = useMemo<FocusedBody>(() => {
    if (section === null) {
      return { empty: false, headings: NO_HEADINGS, markdown: '' };
    }

    if (focus === undefined || !filtering) {
      return {
        empty: false,
        headings: section.headings,
        markdown: section.markdown,
      };
    }

    const markdown = focus.apply(section.markdown);

    return {
      empty: markdown.trim() === '',
      headings: extractMarkdownOutline(markdown),
      markdown,
    };
  }, [filtering, focus, section]);

  /** 筛空才给提示：没筛空时正文区不该多出一行字 */
  const emptyHint = body.empty
    ? (focus?.emptyHint ?? DEFAULT_EMPTY_HINT)
    : null;

  return {
    checked,
    emptyHint,
    filtering,
    headings: body.headings,
    markdown: body.markdown,
    setChecked,
    visible,
  };
};
