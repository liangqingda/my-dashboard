# AlbumActions

相册页标题栏唯一的手动操作：一颗「设置」图标按钮 + 设置弹层。刷新与全屏由 `MenuContentLayout` 内置，不在这里重复放按钮。

## 契约

- 只接 `settings`（`useAlbumSettings` 的返回值），面板只读值、只回调。
- 目录选择走 `@/utils/pick-directory` 的原生选择框；取消不改设置，失败只用 `notify` 提示。
- 弹层开合状态在本组件内部，不占页面状态。
