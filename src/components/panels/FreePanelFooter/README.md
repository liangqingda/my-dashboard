# 弹层面板底部收尾（`FreePanelFooter`）

右侧「重置」一行。**只管排布、按钮形态与置灰口径**，动作由调用方给。

| 项 | 约定 |
| --- | --- |
| 结构 | `Group gap={8} wrap="nowrap" justify="flex-end"`：右侧 `Button variant="subtle" size="compact-xs"`（`flex: 0 0 auto`，不被挤掉）。自身只给左右 `12px` 与下侧 `10px` 留白，**上方不垫**——上间距由 `FreePanelBody` 的底部 padding 提供，两处都垫会叠成一圈松空 |
| props | `disabled`（无条件可清时置灰，口径由调用方判）、`onReset`、`className`（落到外壳行，锁底部固定 / 不收缩等布局） |
| 不负责 | 有没有条件生效、重置清什么、重置后要不要落存储 |

## 它锁住什么

同一动作（底栏「重置」）全站只有一种形态：走组件库 `Button`，不手写 `UnstyledButton` +
自定义 scss；外观改动只改这里，按钮文字的 `type="button"` 也一并固定，避免在弹层里被当成表单提交。

## 不加边界说明文案

这一行**不提供**左侧那句「只影响列表、不动笔记」之类的边界 / 口径说明；除非明确要求，面板底部不再补这类描述文字。
