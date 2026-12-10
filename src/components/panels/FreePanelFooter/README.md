# 弹层面板底部收尾（`FreePanelFooter`）

右侧「重置」一行。**只管排布、按钮形态、上边界形态与置灰口径**，动作由调用方给。

| 项 | 约定 |
| --- | --- |
| 结构 | `Group gap={8} wrap="nowrap" justify="flex-end"`：右侧 `Button variant="subtle" size="compact-xs"`（`flex: 0 0 auto`，不被挤掉）。四向留白由这一行自己收口：上下 `10px`、左右 `12px`；内容区与这一行之间不另加 gap |
| props | `disabled`（无条件可清时置灰，口径由调用方判）、`onReset`、`scrolling`（上方内容还能继续往下滚，默认 `false`）、`className`（落到外壳行，锁底部固定 / 不收缩等布局） |
| 不负责 | 有没有条件生效、重置清什么、重置后要不要落存储；滚动位置怎么判（归 `useScrollEdge`，只把结果传进来） |

## 它锁住什么

同一动作（底栏「重置」）全站只有一种形态：走组件库 `Button`，不手写 `UnstyledButton` +
自定义 scss；外观改动只改这里，按钮文字的 `type="button"` 也一并固定，避免在弹层里被当成表单提交。

## 上边界：常态实线，滚动中换软影

- 常态是 `border-top: 1px solid var(--app-panel-footer-line)`：比 `--app-line` 淡一档的专用令牌
  （`global.scss` 亮暗各一档），在面板底色上只留隐约一道，白底也不显硬。
- 上方内容还能继续往下滚时传 `scrolling`：这条实线置透明，换成 `--app-float-shadow-edge`
  向上软影。还在滚动时实线是**假的**边界（下面明明还有内容），软影才是「可继续滚」的暗示。
- 滚到底后调用方撤掉 `scrolling`，实线自己回来。
- 这套切换只在本组件内，页面不自己写 `box-shadow` / `border-top` 去覆盖。

## 不加边界说明文案

这一行**不提供**左侧那句「只影响列表、不动笔记」之类的边界 / 口径说明；除非明确要求，面板底部不再补这类描述文字。