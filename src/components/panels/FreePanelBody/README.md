# 弹层内容区容器（`FreePanelBody`）

弹层壳里、分组块 / 字段之外那一层**外边距容器**：把内容收口到弹层内壁的四周留白。

| 项 | 约定 |
| --- | --- |
| 结构 | 纵向 flex 容器；四周外边距由 `padding`（px，默认 12）给，不设内部 gap、不承担滚动 |
| props | `children`、`padding`（可选，默认 12；紧凑小面板传 8）、`padBottom`（可选，默认 `true`；上接 `FreePanelFooter` 时传 `false`） |
| 不负责 | 字段 / 分组块的块内边距（归 `FreePanelField` / `FreePanelGroup` 自己）；内容之间的间距（归调用方 `Stack` / `Group`）；滚动与底部收尾行（归内容滚动区与 `FreePanelFooter`） |

## 它锁住什么

「弹层内容区到弹层边缘」的四周留白全站只有一档口径：外边距不写进各面板自己的样式，
统一在这一层给；调用方只往里放字段组 / 分组块，不自己抄 padding 字面量。

### 上接 footer 时让掉底边距

紧邻 `FreePanelFooter` 的面板把 `padBottom` 置 `false`：底部间距归 footer 的顶部 padding，
避免内容壳底边距与 footer 顶边距叠成一圈空留白。其余三面留白仍由本容器收口。

自带行内留白的整列菜单（`PreviewItemList`）不走这里，外边距由列表组件自己收口。
