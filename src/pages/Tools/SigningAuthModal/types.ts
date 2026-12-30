/**
 * 签名授权弹窗的入参：一次安装的钥匙串密码在站内收齐，替掉 macOS 的系统弹窗。
 *
 * 密码归组件自己暂存（关窗即作废），外面只拿确认那一刻的值去触发命令。
 */

/** 授权窗入参 */
export type SigningAuthModalProps = {
  /** 是否打开 */
  opened: boolean;
  /** 标题：说清这一窗要干什么（如「Documents App · 授权签名」） */
  title: string;
  /** 确认按钮文案：装之前顺手授权是「授权并安装」，只补授权是「授权」 */
  confirmLabel: string;
  /** 请求进行中：确认按钮 loading，整扇窗关不掉 */
  loading: boolean;
  /** 后端回的失败原因（密码不对这类），留在窗里就地重输；没有为 `null` */
  error: string | null;
  /** 取消 / 关闭 */
  onCancel: () => void;
  /** 点确认：密码由组件当场给出，不往外留 */
  onConfirm: (password: string) => void;
};
