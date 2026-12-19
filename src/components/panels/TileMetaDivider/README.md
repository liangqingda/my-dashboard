# TileMetaDivider

（公共组件：瓦片末行相邻两段信息之间的短竖线，全站唯一一份）

`1px × 10px`、`background: currentColor` + `opacity: 0.35`：跟着那一行的文字色走，亮色 / 暗色主题自动反转。

## 谁的

- `GridTile` 的末行：页面给的 `meta`（更新时间 / 体积）与 `tag`（已归档 / 学习中 这类状态徽标）之间。
- 文件页 `FileTile` 的末行：体积与视频时长之间。

## 不锁什么

- **只在同一行相邻两段之间画**：单段信息不画；有第二段才插，别把竖线当分隔符预置在文案里。
- 间距归父级：父容器（`GridTile` 的 `.meta`、`FileTile` 的 `.meta`）给 `gap: 8px`，这里只管竖线本身。
- 与 `GroupDivider`（图标按钮之间的 16px 竖线）不是一回事，别互相替代。
