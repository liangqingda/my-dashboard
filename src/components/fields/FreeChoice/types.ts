/** 勾选项（复选框 / 单选框）的入参：外观、热区与 tooltip 都在组件里，语义归调用方 */
export type FreeChoiceProps = {
  /** 画哪种标记：复选框（多选、可半选）/ 单选框（一次选一个） */
  control: 'checkbox' | 'radio';
  /**
   * 文案：给了一词标签就是「可点的一项」（自带热区与 tooltip）；
   * 不给就只剩一个裸标记——热区由所在的那一行提供（可点行里当指示位用）。
   */
  label?: string;
  /** hover 时补一句这一项指什么；不传就不挂 tooltip（只有带 `label` 时才挂） */
  hint?: string;
  /** 勾选态：独立使用、或只读展示时由调用方给 */
  checked?: boolean;
  /** 半选：一组里勾了一部分（只对复选框有效，单选框会忽略） */
  indeterminate?: boolean;
  /** 勾选变化；放在 `Checkbox.Group` / `Radio.Group` 里时不传，由组接管 */
  onChange?: (checked: boolean) => void;
  /** 值：放在组里由组接管勾选 */
  value?: string;
  /** 不可点（如正在提交）：不给热区、不给小手 */
  disabled?: boolean;
  /** 只读展示：勾选态由所在行算，点标记本身不改选（也不抢行的点按） */
  readOnly?: boolean;
};
