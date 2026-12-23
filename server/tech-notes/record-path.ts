/** 本机正文接口和构建快照共用 learn-tech 的方案库路径边界。 */
export const isTechRecordPath = (value: string): boolean =>
  /^(?:solutions|interviews|frontier)\//u.test(value) &&
  value.endsWith('.md') &&
  !value.includes('..');
