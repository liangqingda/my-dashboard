# GroupSections

（公共组件：网格 / 列表的分组段外壳，全站唯一一套段容器）

一颗 `GroupHeader` + 可折叠段体，段与段之间一条分割线。文件页目录网格（`DirectoryGrid`）与
笔记页集合网格（`CollectionGrid`）的「分组展示」都走这一份；改段间距、分割线、收起动画只改这里。

## 职责边界

- **只做外壳**：段名、条数、折叠箭头与整行可点在 `GroupHeader` 里；段体的排布（网格列宽、行距、
  瓦片 / 行本身）由调用方通过 `groups[].content` 给，本层不判断分组依据、不排序、不剔空段。
- **收起集合与切换动作归调用方**：走 `@/hooks/useGroupCollapse`，与同页面的表格分段共用一份时
  两边同步；本层只按传入的集合画折叠态。
- **收起动画**在 `useGroupBodyAnimation`（实测高度 → `max-height` 过渡，结束再交还自然高度）；
  没有高度可动的视图（表格收起即卸载行）不接本组件，自己在段头上接 `GroupHeader`。
- **段间距（12px）与段头段体间距（10px）都落成段头的内边距**，段容器不留 gap：
  段头整行（含程序坞页那条能点的路径）因此长高，点击热区跟着大一圈；实现见 `index.scss` 的
  `.group > :first-child` 与 `.group + .group > :first-child`，两处几何与旧口径逐像素一致。
- 服务页的列表分段（卡片内、贴合卡片内边距、段间只留一条线）仍由 `ServicesManager` 自己排：
  分隔与内边距跟卡片一致，不属于网格段这一套。

## Props（`types.ts`）

| prop | 作用 |
| --- | --- |
| `groups` | 要铺的段：`{ key, label, labelInteractive?, count?, content }`，顺序即渲染顺序；空段调用方先剔掉。`label` 收文字或节点（节点用于路径这类段名，如程序坞页）；段名自带可点控件时给 `labelInteractive: true`，折叠只留左侧箭头（见 `GroupHeader`） |
| `collapsedGroups` | 已收起的段键集合 |
| `onToggleGroup` | 切换某一段的展开 / 收起 |

`key` 类型由调用方给定（文件页是条目组键、笔记页是条目类型键）。

## 坑

- 段体里别自己写 `max-height` / `overflow`：裁剪与裁剪边距（放行瓦片 hover 放大的一档）都在这里，
  改一格会连带段边界的描边断口。
- 分割线只认 `.group + .group`：调用方插入别的兄弟节点（空态、提示条）要放在段列表外面，
  插在两段之间会把分割线断掉。
- 段头文字与条数只许走 `GroupHeader`（结构检查 7.7），别在这里另拼一行标题。
