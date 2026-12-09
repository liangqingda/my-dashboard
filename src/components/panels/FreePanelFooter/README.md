# 弹层面板底部收尾（`FreePanelFooter`）

右侧「重置」一行（左侧边界说明可选）。**只管排布、按钮形态与置灰口径**，文案与动作由调用方给。

| 项 | 约定 |
| --- | --- |
| 结构 | `Group gap={8} wrap="nowrap"`：传了 `hint` 时左右两端（`space-between`），左侧 `Text c="dimmed" size="xs"`（`flex: 1 1 auto` + `min-width: 0`，可换行可压缩）+ 右侧 `Button variant="subtle" size="compact-xs"`（`flex: 0 0 auto`，不被说明文字挤掉）；不传 `hint` 时重置靠右。上下 `10px`、左右 `12px` 留白由这一行收口（容器不再另留底边距）；内容区与这一行之间不再另加 gap，间距全由这里的 padding 给 |
| props | `hint`（左侧边界说明，可选）、`disabled`（无条件可清时置灰，口径由调用方判）、`onReset`、`className`（落到外壳行，锁底部固定 / 不收缩等布局） |
| 不负责 | 有没有条件生效、重置清什么、重置后要不要落存储 |

## 它锁住什么

同一动作（底栏「说明 + 重置」）全站只有一种形态：走组件库 `Button`，不手写 `UnstyledButton` +
自定义 scss；外观改动只改这里，按钮文字的 `type="button"` 也一并固定，避免在弹层里被当成表单提交。
