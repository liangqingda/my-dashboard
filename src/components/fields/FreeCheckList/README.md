# FreeCheckList

多选筛选清单：顶部一行「全部…」，下面按顺序铺选项（可带父组）。**全选 / 半选 / 未选三态只有这一份实现**，筛选项的渲染与热区也只有这一份。

## 何时用

- 弹层 / 面板里「一组可多选的筛选项」：顶部「全部分类」「全部类型」这类全选行 + 若干复选项。
- 选项需要分组：父组一行（三态），子项缩进。分组只影响渲染与「点父行整组切换」，筛选口径仍由页面决定。
- 页面已经在用 `FreeChoice` 拼「勾选框 + 文案 + 整行热区」时，换成它，不要另拼一遍。

单选项（`control='radio'`）不归这里，继续用 `FreeChoice` 或业务自己的单选列表。

## 用法

```tsx
import FreeCheckList from '@/components/fields/FreeCheckList';

<FreeCheckList
  allLabel="全部分类"
  entries={[
    { kind: 'item', key: 'verbal', label: '言语理解', icon: '📖' },
    {
      kind: 'group',
      key: 'reading',
      label: '阅读',
      icon: '📚',
      items: [{ kind: 'item', key: 'detail', label: '细节题' }],
    },
  ]}
  selected={categoryKeys}
  onChange={setCategoryKeys}
/>
```

- `entries`：`{ kind: 'item', key, label, icon? }` 或 `{ kind: 'group', key, label, icon?, items }`，按数组顺序渲染；`icon` 是分类自带的 emoji，父组行与子项都可带；`key` 就是勾选集合里存的值。
- `selected` / `onChange`：已选键与回写，状态由页面持有。
- `allLabel`：全选行文案（「全部分类」「全部类型」）。

- `collapsible`：长清单折叠，默认展开。收起时只留一行「『全部…』+ 已选摘要 + 箭头」，摘要按状态写「全部 / 已选 N 项 / 未选」。收起时整行（勾选框 + 文案 + 摘要）点一下即展开，箭头单独负责展开 / 收起；展开后整行仍是全选 / 清空。短清单（类型、文件分类）不开。

## 选择口径

选择按字面渲染：勾满时「全部」行与每个子项都勾上；点「全部」行就是全勾 / 全部取消的开关，
已全勾再点即清空。页面筛选按字面生效：勾中的分类才显示，一个都没勾就是没有分类能命中，
列表筛成空；默认值由页面自己决定（技术笔记、公考默认全选）。

## 行为约定

- 全选行：勾满时勾上，勾一部分时半选，一个没勾时为空；点它一次全选、再点一次全部取消。
- 整行可点：勾选框是 `readOnly` 指示位，点击热区是整行（含文字）。
- 半选：勾了一部分才半选；空集合本身不算半选，避免「什么都没选却显示半选」。
- 父组行：组内全勾 = 勾上，勾一部分 = 半选；点父行 = 组内全勾 / 全清；父行图标由 `group.icon` 给，与子项同一位置。
- 折叠只影响子项是否铺开：勾选状态、筛选结果不变；收起时列表下方的分割线一并隐藏。
- 整行热区：勾选框是 `readOnly` 指示位，点整行才算操作；折叠表头的整行（含右侧摘要）也是一个按钮，不会留下点不动的死区。
- 「全部」行与选项之间有一条 `Divider`，与既有筛选面板的排布一致。
- 行样式（padding、字号、hover 浅底、子项缩进）都由本组件给，页面不要再写 `.row`。

## 相关

- 勾选标记本身：`FreeChoice`（`readOnly` + `indeterminate`）。
- 面板外壳与底栏：`FreePanelBody` / `FreePanelFooter`。