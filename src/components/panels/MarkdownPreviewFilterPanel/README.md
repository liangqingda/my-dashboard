# MarkdownPreviewFilterPanel

预览弹窗 header 里「筛选」按钮点开的面板：**关键词 + 范围**两档，改动即时生效，没有「应用」按钮。
英语笔记预览（讲解 / 习题 / 错题）、公考笔记预览（错题 / 练习历史 / `##` 小节）之外，
技术笔记、学习笔记与文件页的内置预览也用它，范围档是当前正文的 `##` 小节。
范围档由页面给，所以同一套交互可以筛「讲解 / 习题 / 错题」，也可以筛「某个 `##` 小节」。

## 用法

```tsx
<MarkdownPreviewFilterPanel
  active={active}
  keyword={keyword}
  navigation={navigation}      // 弹窗层给的命中导航，null 表示当前不可导航
  onKeywordChange={setKeyword}
  onReset={reset}              // 底栏「重置」：把两档都清回默认
  onScopeChange={setScope}
  placeholder="题目、答案、讲解里搜"
  scope={scope}
  scopeData={[{ value: 'all', label: '全部内容' }, ...sections]}
/>
```

- **无状态**：条件和持久化都在页面的 hook 里。面板只回传改动；「换一篇 / 刷新页面仍保留」因此
  只有页面一处实现，面板不碰 `localStorage`。
- **范围值是字符串**：`all` 表示不筛；其余值由页面定义（英语用枚举，公考用小节标题）。
  当前文档不存在该范围时，页面应回退成「全部」展示，但保留存储值，切回有该节的文档时自动还原。
- **`navigation`**：由 `MarkdownPreviewModal` 的 `filter.render(navigation)` 传进来。
  没有关键词、零命中、非预览态时是 `null`，此时回车与「当前 / 总数」都不出现。
- **回车导航**：输入框内 `Enter` 下一个命中、`Shift + Enter` 上一个；只在 `navigation.total > 0` 时
  拦截默认行为（避免触发外层表单提交或弹窗关闭）。
- **命中计数**：输入框 `description` 一行——无关键词不显示，零命中显示「无匹配」，
  否则 `当前 / 总数`（从 1 起）。
- **重置置灰**：`active` 为 false 时底栏「重置」不可点；`active` 的口径必须与页面
  `filter.active` 一致，否则会出现「面板说没条件、正文却筛过」。
- **下拉浮层**：`FreeSelectField` 已固定 `withinPortal + zIndex`，弹窗里不会被裁切，这里不再处理。
- **范围只有一项时不摆下拉**：`scopeData` 只剩「全部内容」时（这份文档没有可分的节）只留关键词一档，
  不露一个点了也不变的下拉。

## 不管什么

- 不解析 Markdown、不判断哪块算「讲解」或「某个小节」——那是页面 `utils/filter-markdown.ts` 的事；
  面板只拿一个范围值和关键词。
- 不做高亮、不滚动：命中定位与 `<mark>` 由弹窗层的 `navigation` 与渲染完成。
- 不提供多选、不做「与 / 或」组合：范围单选 + 关键词包含，两档同时生效即「与」。

## 相关

- 宿主弹窗与 `filter` 契约：`src/components/modals/MarkdownPreviewModal/types/filter.ts`
- 切块能力（按标题分块、祖先标题）：`src/utils/markdown-chunks.ts`
- 英语页的范围语义：`src/pages/EnglishReviewNotes/NoteFilter/`
- 公考页的范围语义：`src/pages/GovJobNotes/utils/filter-markdown.ts`
- 通用「`##` 小节 + 关键词」：`src/hooks/useSectionPreviewFilter.tsx` 与 `src/utils/markdown-filter.ts`
  （技术笔记 / 学习笔记 / 文件页及其程序坞后备窗都用这一份）