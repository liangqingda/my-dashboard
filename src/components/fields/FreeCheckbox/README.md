# 勾选项（`FreeCheckbox`）

「一个方框 + 一行文字」这类勾选项的唯一形态。删除确认层的勾选、弹窗 header 的「只看某类内容」
勾选都用它，别处不再自己拼 `Checkbox` + `Tooltip` + 一套 classNames。

| 项 | 约定 |
| --- | --- |
| 外观 | `xs` 方框（16px）+ 13px 标签（`--app-ink-soft`），标签行高写死 16px 与方框同高 |
| 热区 | **整项都可点 / 可 hover**：自带 4px / 8px 内边距、圆角 6px、`cursor: pointer`（连子元素的默认箭头也盖掉）；不给负边距 |
| 状态 | hover 与 `focus-within` 同一层浅底（`--app-surface-hover`）；禁用时不给底、`cursor: not-allowed` |
| 对齐 | 方框与文字的纵向对齐挂在 Mantine 的 `body`（内层 flex）上；`root` 只是外层可点壳，不是对齐容器 |
| 文案 | `label` 只放一个词；细节传 `hint` 走 hover 的 tooltip，不占正文位置 |
| props | `label` / `hint` / `checked` / `onChange(checked)` / `value` / `disabled` |

## 两种用法

- **独立开关**（如弹窗 header 的「只看错题」）：传 `checked` + `onChange`，状态由调用方持有
  （要不要持久化、存在哪个命名空间都由调用方定）。
- **多选组里的一项**（如删除确认的「这次删什么」）：放进 `Checkbox.Group`、只传 `value`，
  勾选集合由组接管，本组件不再传 `checked` / `onChange`。

## 什么时候不该用它

- 需要「开 / 关立即生效」并且是一整行的设置项：用 `Switch`（勾选框表达的是「选中了哪些」，
  不是「某个开关现在是什么状态」）。
- 只是给一段说明配一个布尔条件、且文案超过一行：这已经不是「一个词 + 方框」的形态，
  另按 `FreePanelField` 那类字段排布来写。