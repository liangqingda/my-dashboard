/**
 * 集合网格 / 表格的地址栏契约。
 *
 * 下钻层级写在 `?path=<键链>`：刷新、复制链接、从别处（程序坞页段头的路径）直达同一层都靠它。
 * 页面传给 `useTrailWithUrl` 的就是这一串，别处拼链接也只读它——两处各写一个字面量迟早会漂。
 */

/** 下钻层级的 query 参数名 */
export const TRAIL_QUERY_PARAM = 'path';

/**
 * 分组展示时「文件夹」那一段的段键与段名：文件夹自成一段，不是条目类型。
 *
 * 网格、表格与各页的收起集合全集都读这一份——段键写两处，清旧状态时就会漏掉一个。
 */
export const FOLDER_SECTION_KEY = 'folder';

export const FOLDER_SECTION_LABEL = '文件夹';
