# 可排序表头（`SortableTh`）

表格里「可排序的列标题」的唯一入口：渲染整个表头单元格（`FreeTable.Th` + 标题按钮 + 排序图标），
并把当前排序落到 `aria-sort`。业务表格只决定哪几列可排、列有多宽，不自己拼 `Th` + 图标按钮，
也不各自推 `aria-sort`。

| 项 | 约定 |
| --- | --- |
| 形态 | 标题文字 + 图标一行（`UnstyledButton`），整块可点；未激活是双箭头、悬停才变主色，激活后按方向换成上下箭头 |
| 语义 | `aria-sort` 由组件按 `sort` / `sortKey` 推出（`ascending` / `descending` / `none`），调用方不传 |
| 入参 | `label`（列标题）、`sortKey`（这一列的排序字段）、`sort`（当前排序列与方向）、`onSort`（点列标题）、`className`（列宽等业务增量）；泛型 `Key` 由业务列的键决定 |
| 切换规则 | 点同一列反转方向、换一列用该列的自然默认方向——归 `@/hooks/useTableSort`，这里只管展示与回调 |
| 表头外观 | 表头底色、吸顶、字号与内边距由 `FreeTable` 给，这里只补按钮与图标 |

## 不归它管

- 排序算法：哪条排前面是业务纯函数的事（如技术笔记的 `sortRecords`、英语笔记的 `sortNoteRows`）；
- 列宽：写在使用方自己的样式里，按 `docs/ui-components.md`「表格列宽口径」给固定 `rem`；
- 排序状态持久化：方向不记 localStorage（见 `useTableSort` 头部说明）。