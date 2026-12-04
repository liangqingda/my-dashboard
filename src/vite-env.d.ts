// eslint-disable-next-line spaced-comment -- Vite 类型引用只能是三斜线指令，格式改不了
/// <reference types="vite/client" />

declare module '*.scss' {
  const classes: { readonly [key: string]: string };
  export default classes;
}

/**
 * 构建标识：构建时由 `scripts/vite/build-version.ts` 注入（dev 下固定为 `dev`）。
 * 两类用途：给 chunk 失效重载做「一版只刷一次」的去重键，给新版本提示比对 `/version.json`。
 */
declare const __BUILD_ID__: string;
