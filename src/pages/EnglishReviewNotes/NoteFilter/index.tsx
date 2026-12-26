/**
 * 英语笔记预览的筛选面板（弹窗 header 的筛选按钮点开就是这个）。
 *
 * 面板的外观与交互（关键词 + 回车导航 + 命中计数 + 底部重置）全在公共件
 * `MarkdownPreviewFilterPanel`；这里只定「筛什么」：范围是
 * 全部 / 只看讲解 / 只看习题 / 只看错题（见 `constants.ts`），条件由
 * `hooks/useNoteFilter` 持有并持久化。
 */

import MarkdownPreviewFilterPanel from '@/components/panels/MarkdownPreviewFilterPanel';

import { FILTER_SCOPE_CODEC } from '../constants';

import { SCOPE_SELECT_DATA } from './constants';
import type { NoteFilterProps } from './types';

const NoteFilter = ({
  keyword,
  navigation,
  onKeywordChange,
  onReset,
  onScopeChange,
  scope,
}: NoteFilterProps) => {
  /** 有没有条件生效：没有时「重置」置灰，点了也没东西可清（口径与 hook 里的 active 一致） */
  const active = scope !== 'all' || keyword.trim() !== '';

  return (
    <MarkdownPreviewFilterPanel
      active={active}
      keyword={keyword}
      navigation={navigation}
      onKeywordChange={onKeywordChange}
      onReset={onReset}
      placeholder="题目、答案、讲解里搜"
      range={{
        data: SCOPE_SELECT_DATA,
        onChange: (value) => onScopeChange(FILTER_SCOPE_CODEC.decode(value)),
        value: scope,
      }}
    />
  );
};

export default NoteFilter;
