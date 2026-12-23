export type StudyDirectory = 'study' | 'grammar';

/** 一个领域目录（分类） */
export type StudyCategory = {
  key: string;
  label: string;
  count: number;
};

/** 一篇学习笔记 */
export type StudyRecord = {
  /** 相对笔记仓库根的路径，如 `study/database/表.md` */
  path: string;
  title: string;
  category: string;
  categoryLabel: string;
  /** 文件最近改动时间（ISO 8601），列表「更新时间」列与默认排序用它 */
  updatedAt: string;
};

/** 目录扫描出的整份索引 */
export type StudyIndex = {
  generatedAt: string;
  count: number;
  categories: StudyCategory[];
  records: StudyRecord[];
};
