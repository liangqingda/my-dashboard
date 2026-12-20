# FreeTruncatedText

省略文本的**全站唯一截断入口**：放不下才省略，且只有**确实被截断、且当前被指到**时才弹 tip
展示完整内容。文本本来放得下就不弹提示，不给读者加噪音。

## 锁定了什么

| 项 | 口径 |
| --- | --- |
| 省略 | 默认单行中间省略：头部与尾部都保留，省略号落在**最后一行的水平中间**——前面几行整行填满，省略号之后接着排原文尾部，直到该行右端；`lines` 传几就截到几行。`ellipsis="end"` 改成尾部省略：只留头部，省略号落在最后一行末尾 |
| 选哪个位置 | 只看**这个位置的宽度会不会在静止状态下变**：会变（拖拽列宽、hover 抢份额这类）传 `end`，end 档按当下宽度现量，宽度变了也自洽；不会变就用默认的 middle，头尾信息都留得住 |
| 两档入口 | 文本档传 `text`（纯字符串）：middle 拼法 / 行数截断 / 原文比对都按它算；富内容档传 `children`（行内代码 / 链接这类节点）：单行走尾部省略、`lines={2}` 走两行 clamp，display 与 tip 都是原样节点，不做中间拼法、不比对原文 |
| tip 内容 | 文本档恒为原文（`text`），不接受自定义节点；原文里的换行按原样折行，不并成一行。富内容档 tip 就是 `children` 原样节点 |
| tip 时机 | 被悬停 / 键盘聚焦 **且**（当场量出被截断，或附加块满足 `tipExtraVisible` 条件），三者缺一不弹；附加块条件不满足时不参与判定，tip 只按文案截断出现 |
| 测量时机 | end 档被指到的那一刻才量（`hooks/useIsTruncated`，含 1px 亚像素容差）：单行量宽、多行量高；middle 档必须在节点挂上后、第一帧之前定好拼法——先按行矩形二分出「最后一行的水平中点」落在第几个字符，再二分出尾巴最多放几个字（`utils.ts`）；文案或行数变了用 `useLayoutEffect` 补算一次；两档都不挂常驻 `ResizeObserver` |
| tip 挂载 | 用 `Tooltip` 的 `target` 指向文本节点、挂在旁边，不替换文本元素本身（焦点与鼠标状态留在原地） |
| tip 可移入 | 浮层 `opened` 由本组件控制，所以 `interactive` + `safePolygon` 在这里不起作用：长值撑满上限后要能滚，就必须让指针进得去。做法是 `useHoverIntent(…, { closeDelay: HOVER_LAYER_GRACE_MS })` 给「离开」留一段宽限，tip 的内容体挂 `.app-tip-body` 并接第三个返回值 `tipHandlers`（进体撤销收起、出体重新计时），浮层再开 `interactive` 接住指针 |
| tip 外观 | 玻璃底与虚化取全站 `.app-tip`（68% 墨色底 + 24px 虚化与饱和，暗色自动反转）；本组件只补排版与阴影，`tipDark` 只把色调钉成固定深底。别在这里另写一套底色，也别给 tip 加常驻 + `opacity` 进出场。高度上限与纵向滚动归 `.app-tip-body`（`--app-tip-max-height`）：tip 盒子必须留 `overflow: visible`，否则半个露在外面的箭头被裁掉 |
| 文案更新 | `text` 一变就跟着变：end 档直接渲染新原文；middle 档先回落全文，节点随新文案重挂后再量一次。`truncated` 也按「量的是哪一段」判定，换了文案不沿用上一条的结论 |
| 逐个条目成本 | 列表几百条也只付一次定位实例成本（见 `@/hooks/useHoverIntent`） |

## props

| prop | 类型 | 说明 |
| --- | --- | --- |
| `text` | `string` | 文本档：文本内容，也是 tip 内容（与 `children` 二选一） |
| `children` | `ReactNode?` | 富内容档：节点原样渲染进单元格、原样进 tip（与 `text` 二选一；`lines={2}` 走两行 clamp，middle 拼法不适用） |
| `className` | `string?` | 只管字号 / 颜色 / 布局；**不要自己写 `overflow` / `text-overflow`** |
| `onClick` | `() => void?` | 传了就渲染成 `UnstyledButton`（可点条目），不传是 `span` |
| `disabled` | `boolean?` | 按钮不响应点击，且不弹 tip（编辑态这类场景） |
| `inline` | `boolean?` | 夹在一行文字里时用 `inline-block`；默认整块占满容器宽度 |
| `position` | `FloatingPosition?` | tip 方向，默认 `right`；贴边 / 被遮挡时改 `top` 等 |
| `lines` | `number?` | 最多保留行数，默认 `1`（正整数）；传 2 及以上按行截断并按高度判断截断 |
| `ellipsis` | `'end' \| 'middle'?` | 省略位置，默认 `middle`（保留头尾、省略号落在最后一行的水平中间）；**宽度会在静止状态下变的位置**（可拖列宽、hover 让列变宽）传 `end` |
| `tipDark` | `boolean?` | tip 固定深底浅字、不随主题反转；压在媒体画面上的提示用，普通卡片上仍自适应配色 |
| `tipExtra` | `ReactNode?` | tip 正文下方附加的一块内容（如子标题清单）；传了它即便标题未截断也会弹 tip，可点击的行随浮层 `interactive` 一起移入 |
| `tipExtraVisible` | `boolean?`（默认 `true`） | 附加块当前是否满足弹出条件；false 时附加块不参与「该不该弹 tip」的判定，tip 只在文案被截断时出现 |

## 边界

- **middle 档的拼法依赖容器实际排版，只在节点挂上 / 文案或行数变化时算一次**：窗口缩放、分栏 /
  网格列宽变化不会自己重算，要等文案或 `lines` 再变一次才补算。宽度会在静止状态下变的位置
  （拖拽列宽、hover 抢份额）必须显式传 `ellipsis="end"`，别指望 middle 跟上。
- 中间省略按字符切分，含 astral 码位（部分 emoji）的文案可能切断代理对；当前条目场景不涉及。
- 只想给普通文本加提示、不涉及截断：直接用 `Tooltip`，别借它。
- 业务侧不要再手写 `white-space: nowrap` + 省略号 + `Tooltip` 的组合——那是在复制本组件。
