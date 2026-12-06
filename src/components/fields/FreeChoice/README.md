# 勾选项（`FreeChoice`）

「一个标记 + 一行文字」这类勾选项的唯一形态：**复选框与单选框是同一个组件的两档**（`control: 'checkbox' | 'radio'`），
外观、间距、悬停底与可点区只此一份。别处不再自己拼 `Checkbox` / `Radio` + `Tooltip` + `classNames`。

## 两种形态

| 形态 | 怎么用 | 长什么样 |
| --- | --- | --- |
| 带标签（可点的一项） | 传 `label`（一个词），可选 `hint` | 方框 + 6px 间距 + 13px 文字；整项自带 4px / 8px 内边距当热区、圆角 6px、hover 与 `focus-within` 同一层浅底，`cursor: pointer` 连子元素一起盖掉 |
| 裸标记（行内指示位） | 不传 `label` | 只剩方框 / 圆点，不带内边距与悬停底——热区归它所在的可点行（如筛选面板的分类行），免得两层热区套在一起 |

## 固定的几何与配色

| 项 | 值 |
| --- | --- |
| 标记尺寸 | `size="xs"`（16px），全局只此一档 |
| 方框与文字间距 | **6px**（组件库默认 12px，一词标签配 16px 方框时散得像两截；override 写在 `index.scss` 的 `.root .label`） |
| 文字 | 13px / 行高 16px（与方框同高，靠 Mantine 的 body 纵向居中）/ `--app-ink-soft` / 不折行 |
| hover | `--app-surface-hover`（行 / 块的中性悬停态，不染主色——与相邻图标按钮的主色悬停区分开） |
| 禁用 | 由内部 `input:disabled` 判定：不给底、不给小手，`cursor: not-allowed` |

## 勾选态从哪来

- **在组里**（`Checkbox.Group` / `Radio.Group`）：只传 `value`，勾选集合由组接管，不再传 `checked` / `onChange`；
- **独立使用**：传 `checked` + `onChange(checked)`，状态由调用方持有（要不要持久化、存哪个命名空间都由调用方定）；
- **只读展示**：传 `checked` + `readOnly`，点标记不改选，也不抢所在行的点按（筛选面板的分类行就是这样）。

`indeterminate` 只对复选框有效（一组里勾了一部分），单选档会忽略它。

## 什么时候不该用它

- 需要「开 / 关立即生效」的开关：用 `Switch`（勾选表达的是「选中了哪些」，不是「某个开关现在是什么状态」）。
- 文案超过一行、或要配说明 / 错误态的表单字段：这不是「一个词 + 一个标记」的形态，按 `FreePanelField` 那类字段排布写。
- 只是把一组选项竖排成一个列表、且整行可点：标记用裸档（不传 `label`），行本身用 `UnstyledButton`，
  由行提供热区与文字；不要把 `label` 塞进来再改行高去对齐。