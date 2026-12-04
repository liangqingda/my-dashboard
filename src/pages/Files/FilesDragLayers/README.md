# FilesDragLayers

拖拽的两层浮层：跟随指针的拖拽影像（`DragGhost` / `DragTiles`）与点选加入 / 点条目移出时的
飞行动画（`PendingFly`），外加它们与移动会话的收尾联动。

待拖拽区本体不在这里：它是页面左侧贴在侧栏右缘的固定一列（见 `PendingTray`），
排不进浮层。这一层自己 `display: contents`，不占位、不画东西。

影像与飞行动画走 `<Portal>` 挂到文档级，**不能留在页面根里**：全屏时页面根是
`position: fixed; z-index: 150` 的层叠上下文，里面的浮层不管写多高的 `z-index` 都被关在 150 这一层，
会被移动弹窗的遮罩（`z-index: 200`）整片盖住——全屏里像什么都没拖起来。

## 影像两组、按模式分工

- **直接拖模式**：`dragEntries`（自己那批）非空、且页面递进来的 `dragImage`（起拖那刻拷下的整条瓦片快照）
  不为空时画 `DragTiles`——拎的是**整条瓦片**，`dragImage` 为空就什么都不画（不退回小图标）；
- **弹窗模式**：`dragActive` 时画 `DragGhost`（一叠小图标 + 数量），`pending.trayDrag`
  （批量状态下从列表往待拖拽区拖的一程，**不开弹窗**）也走这一条。

两者互斥，同一时刻只有一条在屏幕上。`DragGhost` 的数量红点只在移动会话里出现，往待拖拽区拖的那一程不标。

## 飞入 / 飞出

`pending.flight` 非空时画飞行动画（进 / 出两个方向飞向真正的落脚格），`onDone` 走 `pending.clearFlight`。

## 收尾

会话结束只摘掉**真正移成功**的那几条：读 `useDragMove` 的 `movedPaths` 调 `pending.removePaths`（幂等）。
关窗、Esc 取消时 `movedPaths` 是空的，攒着的条目原样留着。
用 `wasOpen` 记住「开过」再收，避免刚往待拖拽区里加条目就被当成一次会话收掉。
