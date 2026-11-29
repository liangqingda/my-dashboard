# SiteBackgroundConfirm

设为网站背景确认：只替换这台机器的仪表盘背景（顶栏、侧栏与内容区一起），不碰系统桌面、不改图片；随时可以在系统设置里换掉或点「恢复背景」回到默认。

## 职责边界

- 基于 `ConfirmModal` 壳；图片名由 `useSiteBackground` 的 `request` 给，确认动作交回 `confirm`，取消走 `cancel`。
- 这一步是纯本地设置写入（`app:settings.wallpaper`），没有请求态；成功提示由 hook 弹全局通知。

## 坑

- 文案要和「设为桌面墙纸」区分开：一个换系统桌面、一个只换本站背景，别让用户以为会动桌面。
