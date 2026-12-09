# 弹层面板底部收尾（`FreePanelFooter`）

右侧「重置」一行。**只管排布、按钮形态与置灰口径**，动作由调用方给。

| 项 | 约定 |
| --- | --- |
| 结构 | `Group gap={8} wrap="nowrap" justify="flex-end"`：右侧 `Button variant="subtle" size="compact-xs"`（`flex: 0 0 auto`，不被挤掉）。四向留白由这一行自己收口：上下 `10px`、左右 `12px`。内容区与这一行之间不再另加 gap，上间距由这里的 padding 给；上接的内容壳需把底边距让掉（`FreePanelBody` 的 `padBottom={false}`），避免两处叠加 |
| props | `disabled`（无条件可清时置灰，口径由调用方判）、`onReset`、`className`（落到外壳行，锁底部固定 / 不收缩等布局） |
| 不负责 | 有没有条件生效、重置清什么、重置后要不要落存储 |

## 它锁住什么

同一动作（底栏「重置」）全站只有一种形态：走组件库 `Button`，不手写 `UnstyledButton` +
自定义 scss；外观改动只改这里，按钮文字的 `type="button"` 也一并固定，避免在弹层里被当成表单提交。

## 不加边界说明文案

这一行**不提供**左侧那句「只影响列表、不动笔记」之类的边界 / 口径说明；除非明确要求，面板底部不再补这类描述文字。
