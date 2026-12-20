/**
 * 输入法组词判定：这一次按键是不是「输入法在确认候选词」，而不是用户真要敲下这个键。
 *
 * 中文输入法里按回车确认候选词时，浏览器同样会派发 `keydown`：现代浏览器在事件上带
 * `isComposing`，老引擎只给 `keyCode 229`。搜索框不能把这一下当成「提交搜索」——
 * 否则拼音 / 英文还没上屏，列表就先按半截输入筛了一遍。
 */
export const isImeComposing = (event: {
  isComposing?: boolean;
  keyCode?: number;
}): boolean => event.isComposing === true || event.keyCode === 229;
