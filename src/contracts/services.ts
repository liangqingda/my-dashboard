/** 构建结果（`POST /api/build`）：服务页「页面宿主」行的构建按钮读它 */
export type BuildOutcome = {
  /** 是否构建成功 */
  ok: boolean;
  /** 耗时（毫秒） */
  durationMs: number;
  /** 失败原因；成功时为空串 */
  message: string;
};

/**
 * 运行时信息：页面宿主与入口层的状态。
 * 由宿主的 `GET /api/runtime` 返回（`scripts/server/runtime.ts`），服务页据此展示
 * 「页面宿主 / 本机 agent / 入口」三条运行时条目；与 agent 的接口是两条独立链路。
 */
export type RuntimeInfo = {
  /** 页面宿主 */
  host: {
    /** 开发服务器（3000）或预览服务（4173） */
    mode: 'dev' | 'preview';
    /** 宿主监听端口 */
    port: number;
    /** 宿主是否以 https 提供服务 */
    https: boolean;
    /** 这次请求的访问来源，如 https://dashboard.com；取不到时为空串 */
    origin: string;
  };
  /** 入口层 */
  entry: {
    /** 自定义域名的 Host 白名单首项，未配置为 null */
    domain: string | null;
    /** 443 是否在监听（TCP 转发到 preview） */
    httpsPort: boolean;
    /** 80 是否在监听（一律 301 到 https） */
    httpPort: boolean;
    /** `.certs/` 下的证书与私钥是否齐全 */
    certificate: boolean;
  };
};
