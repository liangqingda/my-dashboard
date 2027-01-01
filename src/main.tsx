import '@/styles/vendor.css';
// 日历的中文月份 / 星期名：先注册 dayjs 中文语言包，再由 DatesProvider 指定使用它
import 'dayjs/locale/zh-cn';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import {
  createTheme,
  MantineProvider,
  type BadgeProps,
  type MantineTheme,
} from '@mantine/core';
import { DatesProvider } from '@mantine/dates';
import { Notifications } from '@mantine/notifications';

import App from '@/App';
import AppErrorBoundary from '@/components/feedback/AppErrorBoundary';
import { NOTIFICATION_Z_INDEX } from '@/shelf/constants';
import ServicesProvider from '@/services/provider';
import { MEMORY_COLOR_SCHEME_MANAGER } from '@/settings/utils/color-scheme-manager';
import { readStoredAppSettings } from '@/settings/utils/read-stored-settings';
import { detectLocalCapability, setLocalCapable } from '@/utils/app-mode';
import { ensurePointerOrigin } from '@/utils/pointer-origin';
import '@/styles/global.scss';

const theme = createTheme({
  /*
   * Tooltip 统一抬到 1200：置物架恢复出来的窗口在 1000、置物架条在 1010，
   * 弹窗 header 上的图标 tip 默认 300 会被这两层盖住；tip 本身是浮层，压在最上面才可读。
   */
  components: {
    /*
     * Badge 默认圆角取 sm（4px）、左右内边距压到 4px：状态 / 分类小标签（主键、唯一、
     * 已掌握、状态档…）不要胶囊造型、也不松垮；个别自己写 scss 的浮标（PreviewCounter）
     * 以其自身样式为准。vars 在 size 档 resolver 之后合并，覆盖档位自带的 padding-x。
     *
     * variant 默认 light：所有 tag 恒为浅底深字（见 `docs/badge.md`）。组件库默认是
     * filled（浓底白字），业务漏传 variant 就会冒出一枚反白标签，这里兜住；
     * 纯分类显式传 `default`，不该用外观表达「强调 / 选中」的再另说。
     *
     * light / default 两档的底色不走组件库 palette：暗色下它的 `light` 底会压成近黑、
     * `default` 底是深灰 + 白字，tag 直接和所在面糊在一起。改按语义取自己的 tag 色板
     * （`--app-tag-bg-*` / `--app-tag-ink-*`，浅色主题浅底深字、暗色主题面上暗调 + 亮字），
     * 色板在 `src/styles/global.scss`。
     */
    Badge: {
      defaultProps: {
        radius: 'sm',
        variant: 'light',
      },
      vars: (theme: MantineTheme, props: BadgeProps) => {
        /** light / default 两档都算 tag；filled / outline 等留给明确要另一种外观的场合 */
        const isTag =
          props.variant === undefined ||
          props.variant === 'light' ||
          props.variant === 'default';
        const color = props.color ?? theme.primaryColor;

        return {
          root: {
            '--badge-padding-x': '4px',
            ...(isTag
              ? {
                  '--badge-bg': `var(--app-tag-bg-${color}, var(--app-tag-bg-gray))`,
                  '--badge-color': `var(--app-tag-ink-${color}, var(--app-tag-ink-gray))`,
                  '--badge-bd': 'none',
                }
              : {}),
          },
        };
      },
    },
    Tooltip: {
      defaultProps: {
        /*
         * 玻璃底走全局 `.app-tip`（`src/styles/global.scss`）：68% 墨色底 + 24px 虚化与饱和。
         * 传了自己 `classNames` 的组件（FreeIconAction / IconPopoverButton / FreeTruncatedText）
         * 会整块替换掉这一项，那三处各自带上同名类，别在这里追加第二套色调。
         */
        classNames: { tooltip: 'app-tip' },
        multiline: true,
        zIndex: 1200,
        /* 箭头略放大一档：4px 露在浮层外的尖端太窄，远处几乎看不见；7px 指向更明确 */
        arrowSize: 7,
        styles: {
          tooltip: {
            maxWidth: 'min(360px, calc(100vw - 32px))',
            /*
             * 必须保持 visible：箭头是半个露在浮层盒子外的绝对定位元素，盒子一旦换成
             * `overflow: auto` 就把外露那截裁掉，看起来像「没箭头」。所以高度上限与纵向滚动
             * 收在内容体 `.app-tip-body`（`src/styles/global.scss`）上，由会溢出的 tip 自己挂；
             * 短提示不挂，靠 maxWidth 折行就够。
             */
            overflow: 'visible',
            overflowWrap: 'anywhere',
          },
        },
      },
    },
  },
  defaultRadius: 'md',
  /*
   * 焦点环全站关掉：这个项目里按钮大多是「键盘快捷键也能触发」的图标按钮
   * （md 预览的上一篇 / 下一篇、目录、全屏…），快捷键触发后按钮上再亮一圈主色焦点环，
   * 看起来像是「刚才点的是这个按钮」。输入框的聚焦提示不靠这圈环——Mantine 用
   * `--input-bd-focus` 换边框色，所以关掉环不影响「输入框正在输入」的可读性。
   */
  focusRing: 'never',
  fontFamily:
    'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  fontFamilyMonospace:
    'ui-monospace, SFMono-Regular, Menlo, Monaco, "Cascadia Code", monospace',
  primaryColor: 'teal',
  headings: {
    fontFamily:
      '"Space Grotesk", Inter, ui-sans-serif, system-ui, -apple-system, sans-serif',
    fontWeight: '700',
  },
});

/*
 * 弹窗开合动画的起点：必须在用户第一次点击之前就开始记「是在哪一点的」。
 * 挂晚了（例如等弹窗第一次挂载）会漏掉「按需挂载的弹窗」那一下打开。
 */
ensurePointerOrigin();

/**
 * 先探一次宿主能力再渲染。
 *
 * 同一份构建产物可能跑在 dev、独立 Express 服务（都带本机中间件）或纯静态托管下：
 * 探测到 `/api/capabilities` 才放开读盘 / 选目录 / 写笔记，否则页面回落只读提示。
 * 放在渲染前是因为能力判定是同步读的，晚一步页面会先按「不支持」画一帧再跳变。
 */
const bootstrap = async (): Promise<void> => {
  setLocalCapable(await detectLocalCapability());

  /*
   * 渲染前先把配色读出来：默认值晚一步才生效的话，固定深色 / 跟随系统（系统是深色）
   * 会先闪一帧浅色。管理器不落盘，配色只认 `app:settings` 这一份。
   */
  const initialColorScheme = readStoredAppSettings().colorScheme;

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <MantineProvider
        colorSchemeManager={MEMORY_COLOR_SCHEME_MANAGER}
        defaultColorScheme={initialColorScheme}
        theme={theme}
      >
        {/* 全站日历统一口径：中文、周一为每周第一天 */}
        <DatesProvider settings={{ firstDayOfWeek: 1, locale: 'zh-cn' }}>
          {/* 层级压在全屏拖拽弹窗（700）、搬家全屏遮罩（645）与飞行块（720）之上，
              也压过置物架恢复窗口（1000）与置物架条（1010）：置物架窗口里截图的提示要看得见。
              右上角要躲开 44px 顶栏（否则压住顶栏右侧的设置按钮），下移量写在 global.scss 的
              `.app-notifications`，只对 top-right 生效 */}
          <Notifications
            className="app-notifications"
            limit={5}
            position="top-right"
            zIndex={NOTIFICATION_Z_INDEX}
          />
          {/* 最外层兜底：服务层或整站初始化崩了也只换掉内容，不把 #root 留成白屏 */}
          <AppErrorBoundary title="工作台没能启动">
            <ServicesProvider>
              <App />
            </ServicesProvider>
          </AppErrorBoundary>
        </DatesProvider>
      </MantineProvider>
    </StrictMode>,
  );
};

void bootstrap();
