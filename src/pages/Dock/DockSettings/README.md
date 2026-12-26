# DockSettings（程序坞页的「程序坞设置」）

程序坞页标题栏那颗 `IconSettings` 按钮（`IconPopoverButton` 就近弹层），目前只有一项：
**坞窗「上一个 / 下一个」的切换范围**（组内 / 全部）。

- 值住在全站设置 `app:settings` 的 `dockStepScope`（默认 `all`，与加这项设置之前一致）。
  这里只当入口：读 `useSettings().settings`、改走 `update`，不另存一份，所以坞条、坞窗与这一页读的是同一个值。
- 「组内」的范围是**程序坞页上它所在的那一段**（同页面、同文件夹链），判据是
  `@/dock/utils/dock-source-group` 的 `dockSourceKey`——与这一页分组段头拼路径用的是同一份口径；
  窗口种类不参与。切换的消费点在 `@/dock/utils/dock-window-target` 的 `dockStepShelf` / `dockStepTarget`，
  见 [`src/dock/README.md`](../../../dock/README.md) 的「计数与快捷键」。
- 不放顶栏系统设置面板：它就是程序坞自己的行为，同一件事只留一个入口。
- 一项设置也按「组 + 字段」（`FreePanelGroup` / `FreePanelField`）排：以后往这一页加第二项直接往组里追加。
