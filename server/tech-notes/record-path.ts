/** 本机接口与静态快照只读取登记目录下带领域的 Markdown 正文。 */
export const isTechRecordPath = (value: string): boolean =>
  /^(?:solutions|interviews|frontier)\/[a-z][a-z0-9-]*\/(?:[a-z0-9][a-z0-9-]*\/)*[a-z0-9][a-z0-9-]*\.md$/u.test(value);
