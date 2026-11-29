/**
 * Apple 的 XML plist：把标签流还原成 JS 值（对象 / 数组 / 字符串 / 数字 / 布尔 / base64 数据）。
 *
 * 只服务本机系统自带的固定模板（`AssetsV2` 里的 mobile asset 清单这类）：
 * 没有 DOCTYPE 校验，不认 `<date>`，认不出的标签就地忽略。
 * 之所以不用 `plutil -convert json`：这些清单里有 `<data>`（校验值、签名），
 * JSON 格式表达不了二进制，`plutil` 会直接报 `Invalid object in plist for JSON format`。
 */

/** 五类实体：Apple 的 plist 只转义这几个 */
const decodeEntity = (value: string): string =>
  value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');

/** 值类标签：内部文本收成一个值（`data` 会跨多行，要一路攒到闭合） */
const VALUE_TAGS: ReadonlySet<string> = new Set([
  'key',
  'string',
  'integer',
  'real',
  'data',
]);

/** 一次解析：`plist` / `date` / DOCTYPE / 注释都不产生值 */
export const parseXmlPlist = (xml: string): unknown => {
  type Container = { kind: 'dict' | 'array'; value: unknown };

  /** 标签与文本切成两种 token：`<...>` 与两标签之间的文本 */
  const tokens = xml.match(/<[^>]*>|[^<]+/g) ?? [];

  const stack: Container[] = [];
  let root: unknown = null;
  let pendingKey = '';
  let valueTag: string | null = null;
  let buffer = '';

  /** 把值挂到栈顶容器；没有容器就当作顶层结果 */
  const attach = (value: unknown): void => {
    const top = stack.at(-1);

    if (top === undefined) {
      root = value;

      return;
    }

    if (top.kind === 'array') {
      (top.value as unknown[]).push(value);

      return;
    }

    const target = top.value as Record<string, unknown>;

    target[pendingKey] = value;
    pendingKey = '';
  };

  /** 值类标签闭合：按标签类型把攒到的文本收成一个值 */
  const flush = (name: string): void => {
    const text = decodeEntity(buffer);

    buffer = '';
    valueTag = null;

    if (name === 'key') {
      pendingKey = text;

      return;
    }

    if (name === 'integer') {
      attach(Number.parseInt(text.trim(), 10));

      return;
    }

    if (name === 'real') {
      attach(Number.parseFloat(text.trim()));

      return;
    }

    if (name === 'data') {
      attach(text.replace(/\s+/g, ''));

      return;
    }

    attach(text);
  };

  for (const token of tokens) {
    if (!token.startsWith('<')) {
      if (valueTag !== null) {
        buffer += token;
      }

      continue;
    }

    const head = /^<(\/?)([A-Za-z][\w:-]*)/.exec(token);

    if (head === null) {
      continue;
    }

    const closing = head[1] === '/';
    const name = head[2].toLowerCase();

    if (name === 'dict' || name === 'array') {
      if (closing) {
        stack.pop();
      } else if (!token.endsWith('/>')) {
        const value: unknown = name === 'dict' ? {} : [];

        attach(value);
        stack.push({ kind: name, value });
      }

      continue;
    }

    if (name === 'true' || name === 'false') {
      attach(name === 'true');

      continue;
    }

    if (!VALUE_TAGS.has(name)) {
      continue;
    }

    if (closing) {
      flush(name);

      continue;
    }

    valueTag = token.endsWith('/>') ? null : name;
    buffer = '';

    if (token.endsWith('/>')) {
      flush(name);
    }
  }

  return root;
};
