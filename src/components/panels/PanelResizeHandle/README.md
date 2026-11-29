# PanelResizeHandle 面板边缘拖动条

面板**右边缘**的拖动条：拖右边缘改宽度、拖到接近左边算收起，按下后没有位移就是「点了一下边缘」。
弹窗的标题目录列与页面主导航列都铺它，两处的行为与外观必须一致。

## 锁了什么

- 11px 宽热区压在面板右侧分界线上，`cursor: col-resize`，`touch-action: none`；
- 平时不显形，hover / 聚焦 / 拖动时浮出 2×26 的短竖线；聚焦用主色 1px 描边（全站焦点环已关，这一处
  自己留可见提示）；
- 收起时改成贴边 13px 窄轨，只露一个向右箭头，hover / 聚焦转主色；
- `role="separator"`、`aria-orientation="vertical"`、`tabIndex={0}`，`aria-label` 由 `name` 拼成
  「展开 / 收起 + 称呼」；
- 减弱动效时竖线不做淡入淡出。

## 不管什么

- **手势与提交口径**（点击与拖动的区分、收起阈值、键盘步长、松手落宽）在
  `@/hooks/usePanelResize`，本组件只是把 `handleProps` 铺上去；
- 宽度怎么算、存哪个 `localStorage` 键、怎么落到界面，全归调用方；
- 什么时候整条隐藏（`hidden`）：断点因调用方而异（目录列 ≤720px 变横带、主导航 < sm 变抽屉），
  组件不写死；
- 这一列的称呼由 `name` 给。

## props

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `collapsed` | `boolean` | 是否收起：收起时走贴边窄轨（箭头）那一档 |
| `handleProps` | `PanelResizeHandlers` | 由 `@/hooks/usePanelResize` 返回的指针 / 键盘事件属性 |
| `hidden` | `boolean`（可选） | 整条不渲染；调用方按自己的断点判断 |
| `name` | `string` | 这一列的称呼（`标题目录` / `主导航`），只进 `aria-label` |

## 坑

1. **父级必须是定位元素**：拖动条是 `position: absolute`，包含块取最近的 `position` 祖先
   （弹窗目录列自己是 `relative`，主导航列的 `AppShell.Navbar` 是 `fixed`）。
2. **父级不能 `overflow: hidden`**：展开态热区会伸出面板右侧 5px，被裁掉就只剩一半可点。
3. **收起状态下面板宽度要真的归零**：窄轨按「右边缘已经在内容起点」来定位；面板还留着宽度的
   时候收起，箭头会压在内容上。
4. **拖拽期间调用方要关掉宽度过渡**：否则宽度会逐帧被缓动拖出一截滞后；`dragging` 由 hook 给。
