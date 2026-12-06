# VideoOpenButton

视频那条「用外部播放器打开」的操作按钮：图标是所选播放器的应用图标，点它绕开预览弹窗直接交给外部应用。
它是 `EntryTileActions` 里的一员（网格 hover 组、表格操作列都走那一处），不单独挂在媒体旁边。

## 职责边界

- 只管这一颗按钮：图标取 `videoAppIconUrl(app)`，提示写「用 <app> 打开」，读屏写「用 <app> 打开 <文件名>」，
  点击 `stopPropagation` 后回调 `onOpen`。
- **什么时候有它由 `EntryTileActions` 按条目判**（视频 + 调用方给了 `onOpenExternal`），本组件不判分类；
  两套视图共用同一个回调 `openVideoExternal`，按钮集合与位置都在同一组里。
- 图标请求失败（播放器没图标）就 `return null`，整颗不画——不留一个点不动的空位。
- `tipDark` 由外层传：压在缩略图上的一组走浅字档，表格裸排传 false。

## 坑

- 别再把这颗挂到名称 / 体积旁边：它是操作按钮，离操作组一远就会被当成两套东西（也确实容易越走越偏）。
- 外面那层可能整块可点，点击必须 `stopPropagation`，否则会顺带把预览弹窗打开。
