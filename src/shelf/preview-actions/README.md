# PreviewShelfActions

文件页预览能力桥（Context + Provider + 两个 hook，不含 UI）：把「截图落盘、外部打开、编辑（重命名）、删除、墙纸、裁剪」
这些依赖页面运行期的动作，登记到 App 层；置物架里的视频 / 图片窗口按**当前条目 id** 读取，不再拿固定条目的旧闭包。

落点：`context.ts` 只放两个 Context，`provider/` 挂 Provider，`hooks/` 放登记 / 读取 hook，`types.ts` 放契约。

## 锁了什么

- 只做**运行期能力转发**：不持有文件列表，不决定当前是哪一条；窗口传 id，页面按 id 查自己的状态。
- 页面挂载时用 `useProvidePreviewShelfActions` 登记，卸载时清空；**置物架窗口不因此少按钮**：
  页面不在时图片 / 视频窗复用文件页同一套删除 / 墙纸 / 裁剪 / 截图 / 外部打开 hook，只把数据源换成快照列表，
  并在窗口内渲染删除 / 墙纸确认层（`useShelfImageActions` / `useShelfVideoActions`）。
- 能力对象必须按条目 id 回调：`onRequestEdit(id, name)` / `onRequestDelete(id)` /
  `onRequestWallpaper(id, name)` / `onOpenExternal(id)`；窗口翻到另一条后仍操作正确的那一条。
- **编辑（重命名）没有窗口内的后备版本**：改名弹窗是页面那一扇，页面不在时窗口不传这个能力，
  那颗编辑按钮跟着不出现——与「依赖某一页设施的动作在该页不在时不出现」同一口径。
- 回调引用要稳定（页面侧用 `useCallback` 或等价写法），否则 Provider 的 `actions` 更新会反向触发表格页面重渲染。
- Provider 挂在 `ShelfProvider` 外层；读取 hook 只在置物架窗口里用。

## 契约

```ts
type PreviewShelfActions = {
  blocked: boolean;
  video: {
    externalApp?: string;
    onCapture: (dataUrl: string, captureDir: string) => Promise<...>;
    onOpenExternal: (id: string) => void;
    onPickDir: () => Promise<string | null>;
    onRequestDelete: (id: string) => void;
    onRequestEdit: (id: string, name: string) => void;
  };
  image: {
    onCrop: (request: ImageCropRequest) => Promise<...>;
    onRequestDelete: (id: string) => void;
    onRequestEdit: (id: string, name: string) => void;
    onRequestWallpaper: (id: string, name: string) => void;
    onRequestSiteBackground: (id: string, name: string) => void;
  };
};
```

页面不在时，视频的截图 / 选目录 / 删除、图片的裁剪 / 删除 / 墙纸都由窗口后备能力完成；
编辑（重命名）只有页面在时才转发（见上一条），所以它没有窗口内的后备版本。
视频的外部打开始终有 `@/utils/open-file` + 快照里的 `externalApp` 兜底。

`blocked` 会在页面删除 / 墙纸 / 重命名二次确认开着时变 true，置物架窗口据此收掉键位与底层交互；
确认层层级已抬到置物架窗口之上（见 `src/shelf/README.md` 的层级表）。

## 不负责

- 不负责页面内的列表刷新：窗口内的删除 / 裁剪通过同一套文件动作直接影响磁盘与窗口快照；
  文件页重新进入时按最新目录重读。重命名后的列表刷新也归页面。
