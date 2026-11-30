# AlbumGrid

分组段纵向排列，每段一个可折叠标题 + 一组瓦片。

- 瓦片列宽基准由 `--album-tile-width` 透传，列数交给 `repeat(auto-fill, minmax(min(…, 100%), 1fr))` 按容器宽度自己折、剩余宽度均分铺满；不在 JS 里量宽度算列数。
- 平铺（`none`）不画段标题，整份就是一组瓦片；折叠键与分组键同源，换分组方式后自然失效。
- 折叠用 `Collapse` 做高度过渡，段标题走公共组件 `@/components/panels/GroupHeader`。
