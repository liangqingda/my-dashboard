/**
 * 本机能力开关：同一份构建产物在不同宿主下都自洽。
 *
 * 开发服务器、独立 Express 服务 与以后的外壳都提供 `GET /api/capabilities`，
 * 入口在渲染前探测一次，命中才允许页面读盘、选目录、改笔记；纯静态托管
 * （没挂任何中间件）时探测失败，页面回落到只读提示态。
 *
 * 为什么不用 `import.meta.env.DEV`：那个值在构建期就定死了，而同一份 dist
 * 既要在本地服务下全功能、又要能丢到静态托管只读展示，构建期开关只能二选一。
 */

/** 能力端点：任何要挂本机中间件的宿主都得实现它 */
const CAPABILITIES_ENDPOINT = '/api/capabilities';

/** 探测上限：宿主没起时别把首屏吊在一个可能不返回的请求上 */
const PROBE_TIMEOUT_MS = 1500;

/** 当前宿主是否带本机中间件；探测完成前一律按「不带」处理 */
let localCapable = false;

/**
 * 宿主操作系统：取端点回的 `platform`（`process.platform` 的值），
 * 纯静态托管与旧宿主没有这一项，记空串。
 */
let hostPlatform = '';

/** 本机能力是否可用：本地读盘 / 写盘 / 原生选择框都先问它 */
export const isLocalCapable = (): boolean => localCapable;

/**
 * 隔空投送是否可用：只认 macOS + 本机接口。
 *
 * 隔空投送是 Apple 独有的系统能力，网页侧没有任何接口能唤起它，只能由本机中间件
 * 起一段原生助手（见 `src/pages/Files/README.md`）；别的系统、纯静态托管一律不出这颗按钮。
 */
export const canAirDrop = (): boolean =>
  localCapable && hostPlatform === 'darwin';

/** 当前宿主是不是 macOS 本机接口：Apple 链路（真机安装等）只在这一档出可执行入口 */
export const isDarwinLocal = (): boolean =>
  localCapable && hostPlatform === 'darwin';

/**
 * 设定能力状态。
 *
 * @param value 探测结果；入口在渲染前写一次，别处不要改写
 */
export const setLocalCapable = (value: boolean): void => {
  localCapable = value;
};

/** 端点回包：认明确的 `{ local: true }`，另外把 `platform` 记下来给隔空投送这类系统能力用 */
type CapabilitiesPayload = {
  /** 宿主带本机中间件 */
  local: true;
  /** 宿主操作系统；缺省按空串 */
  platform: string;
};

/** 解析回包形状：`local` 不是 `true` 就整个判成不支持 */
const parseCapabilities = (value: unknown): CapabilitiesPayload | null => {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('local' in value) ||
    value.local !== true
  ) {
    return null;
  }

  const { platform } = value as { platform?: unknown };

  return {
    local: true,
    platform: typeof platform === 'string' ? platform : '',
  };
};

/**
 * 本机接口的请求口径。
 *
 * 走中间件时必须实时（目录、笔记随时在变），纯静态托管下这些接口根本不读。
 * 写成函数而不是常量：模块加载早于入口探测，顶层求值会永远拿到「不支持」。
 */
export const localRequestInit = (): RequestInit =>
  localCapable ? { cache: 'no-store' } : {};

/**
 * 取数前确认本机接口可用：启动探测未命中时补探一次，避免旧标签被锁死在只读态。
 *
 * 启动时若宿主尚未就绪，那次探测会超时判成不支持；此后用户在页面上重试 / 刷新时，
 * 直接复用旧的 false 就会一直读不到盘。这里在判定前重探一次，探到支持即放开。
 *
 * @returns 重探后当前宿主是否带本机中间件
 */
export const ensureLocalCapable = async (): Promise<boolean> => {
  if (localCapable) {
    return true;
  }

  localCapable = await detectLocalCapability();

  return localCapable;
};

/**
 * 探测一次宿主能力。
 *
 * @returns 端点回 `{ local: true }` 时为 `true`；超时、404、格式不符一律 `false`。
 *   顺带把宿主平台记进模块，隔空投送这类只有某个系统才有的动作据此判断
 */
export const detectLocalCapability = async (): Promise<boolean> => {
  try {
    const response = await fetch(CAPABILITIES_ENDPOINT, {
      cache: 'no-store',
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });

    if (!response.ok) {
      return false;
    }

    const payload = parseCapabilities(await response.json());

    if (payload === null) {
      return false;
    }

    hostPlatform = payload.platform;

    return true;
  } catch {
    return false;
  }
};
