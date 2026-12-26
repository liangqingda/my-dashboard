# MarkdownPreviewFilterPanel

预览弹窗 header 里「筛选」按钮点开的面板：**关键词一档**，范围一档按需给，改动即时生效，没有「应用」按钮。
英语笔记预览（讲解 / 习题 / 错题）、公考笔记预览（错题 / 练习历史 / `##` 小节）带自己的范围档；
技术笔记、学习笔记与文件页的内置预览不传 `range`，只有关键词一档——那几页共用同一份筛选词。

## 用法

```tsx
<MarkdownPreviewFilterPanel
  active={active}
  keyword={keyword}
  navigation={navigation}      // 弹窗层给的命中导航，null 表示当前不可导航
  onKeywordChange={setKeyword}
  onReset={reset}              // 底栏「重置」：把已给的档都清回默认
  placeholder="当前文档里搜"
/>
```

带范围档的页面再多传一项 `range`：

```tsx
range={{
  value: scope,
  data: [{ value: 'all', label: '全部内容' }, ...sections],
  onChange: setScope,
  label: '筛选范围',           // 可选，默认就是「筛选范围」
}}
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
- **范围只有一项时不摆下拉**：`range.data` 只剩「全部内容」时（这份文档没有可分的节）只留关键词一档，
  不露一个点了也不变的下拉。

## 不管什么

- 不解析 Markdown、不判断哪块算「讲解」或「某个小节」——那是页面 `utils/filter-markdown.ts` 的事；
  面板只拿一个范围值和关键词。
- 不做高亮、不滚动：命中定位与 `<mark>` 由弹窗层的 `navigation` 与渲染完成。
- 不提供多选、不做「与 / 或」组合：范围单选 + 关键词包含，两档同时给了即「与」。

## 相关

- 宿主弹窗与 `filter` 契约：`src/components/modals/MarkdownPreviewModal/types/filter.ts`
- 切块能力（按标题分块、祖先标题）：`src/utils/markdown-chunks.ts`
- 英语页的范围语义：`src/pages/EnglishReviewNotes/NoteFilter/`
- 公考页的范围语义：`src/pages/GovJobNotes/utils/filter-markdown.ts`
- 通用「关键词」档：`src/hooks/usePreviewKeywordFilter.tsx` 与 `src/utils/markdown-filter.ts`
  （技术笔记 / 学习笔记 / 文件页及其程序坞后备窗都用这一份；需要按 `##` 小节收的调用方复用同一份裁块逻辑）