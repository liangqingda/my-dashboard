import type { DbCell, DbResultColumn } from '../types';

/** 插入留空走默认值；修改区分 NULL 和空串，未变更的列不参与写入。 */
export const collectValues = (
  columns: DbResultColumn[],
  original: DbCell[] | undefined,
  values: string[],
  nulls: boolean[],
): Record<string, string | null> =>
  Object.fromEntries(columns.flatMap(({ name }, index) => {
    const value = nulls[index] ? null : values[index] ?? '';
    const previous = original?.[index];
    const unchanged = original
      ? value === (previous === null ? null : String(previous))
      : value === '';

    return unchanged ? [] : [[name, value]];
  }));
