import type {
  TechCategory,
  TechCategoryGroup,
  TechRecord,
} from '@/utils/tech-notes';

import { buildTechGridTree } from './grid';

export type TechDirectory = 'solutions' | 'interviews' | 'frontier';

/** 记录可以省略 kind。正文按实际目录分流，空分类仍由索引中的分组确定归属。 */
export const selectSection = (
  directory: TechDirectory,
  records: TechRecord[],
  categories: TechCategory[],
  groups: TechCategoryGroup[],
) => {
  const directions = new Set(
    groups.find((group) => group.key === 'interview')?.children,
  );
  const sectionCategories = categories.filter(({ key }) => {
    if (key === 'frontier') {
      return directory === 'frontier';
    }

    return directory === (directions.has(key) ? 'interviews' : 'solutions');
  });

  return {
    categories: sectionCategories,
    groups:
      directory === 'solutions'
        ? groups.filter((group) => group.key !== 'interview')
        : [],
    records: records.filter((record) =>
      record.note.startsWith(`${directory}/`),
    ),
  };
};

/** 面试题直接显示方向，前沿动态直接列正文，避免重复进入同名文件夹。 */
export const buildSectionTree = (
  directory: TechDirectory,
  records: TechRecord[],
  categories: TechCategory[],
  groups: TechCategoryGroup[],
) =>
  directory === 'frontier'
    ? {
        count: records.length,
        entries: records,
        folders: [],
        key: 'root',
        label: '全部',
      }
    : buildTechGridTree(records, categories, groups);
