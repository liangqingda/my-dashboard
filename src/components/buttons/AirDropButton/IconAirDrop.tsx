/**
 * 隔空投送图标：底部一个实心圆点 + 上方两道同心弧（AirDrop 的波纹）。
 *
 * tabler 里没有对应图形，自绘一份；配色与描边跟着按钮的 `currentColor` 走，
 * 尺寸按 `sm` 档按钮的 16px 取，与操作条里其它图标一致。
 */

type IconAirDropProps = {
  /** 图标边长（px），默认 16 */
  size?: number;
  /** 描边宽度，与 tabler 图标同一档 */
  stroke?: number;
};

const IconAirDrop = ({ size = 16, stroke = 1.8 }: IconAirDropProps) => (
  <svg
    aria-hidden
    fill="none"
    height={size}
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth={stroke}
    viewBox="0 0 24 24"
    width={size}
  >
    {/* 中心点：与按钮字色同色，做成实心才像投送源 */}
    <circle cx="12" cy="18" fill="currentColor" r="1.9" stroke="none" />
    <path d="M7.6 14.4a6.2 6.2 0 0 1 8.8 0" />
    <path d="M4.5 10.8a10.6 10.6 0 0 1 15 0" />
  </svg>
);

export default IconAirDrop;
