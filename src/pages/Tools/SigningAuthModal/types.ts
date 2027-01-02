/**
 * 签名授权弹窗的入参：一次安装的钥匙串密码在站内收齐，替掉 macOS 的系统弹窗；
 * 命令有可选段（iOS / iPadOS / macOS）时，同一扇窗里先把「装到哪一段」定下来。
 *
 * 密码归组件自己暂存（关窗即作废），外面只拿「授权并安装」那一刻的值去触发命令；
 * 段也一样——没点过就取注册表给的第一段。
 */

import type { ToolTarget } from '@/contracts/tools';

/** 授权窗入参 */
export type SigningAuthModalProps = {
  /** 是否打开 */
  opened: boolean;
  /** 标题：说清这一窗要干什么（如「授权签名并安装」） */
  title: string;
  /** 可选的安装段：空数组就不画「安装到」这一行，确认时只带密码 */
  targets: readonly ToolTarget[];
  /** 请求进行中：确认按钮 loading，整扇窗关不掉 */
  loading: boolean;
  /** 后端回的失败原因（密码不对这类），留在窗里就地重输；没有为 `null` */
  error: string | null;
  /** 取消 / 关闭 */
  onCancel: () => void;
  /** 点「授权并安装」：密码与选中的段由组件当场给出，不往外留 */
  onConfirm: (password: string, target: string) => void;
};
