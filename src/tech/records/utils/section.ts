import type {
  TechCategory,
  TechCategoryGroup,
  TechRecord,
} from '@/utils/tech-notes';

export type TechDirectory = 'solutions' | 'interviews' | 'frontier';

/** 领域在三页间共享，文件夹和筛选项只统计本页实际收录的记录。 */
export const selectSection = (
  directory: TechDirectory,
  records: TechRecord[],
  categories: TechCategory[],
  groups: TechCategoryGroup[],
) => {
  const rows = records.filter((record) =>
    record.note.startsWith(`${directory}/${record.category}/`),
  );
  const counts = new Map<string, number>();

  for (const { category } of rows) {
    counts.set(category, (counts.get(category) ?? 0) + 1);
  }

  return {
    records: rows,
    categories: categories.flatMap((category) => {
      const count = counts.get(category.key);

      return count === undefined ? [] : [{ ...category, count }];
    }),
    groups: groups.flatMap((group) => {
      const children = group.children.filter((key) => counts.has(key));

      return children.length === 0 ? [] : [{ ...group, children }];
    }),
  };
};
