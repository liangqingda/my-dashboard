/**
 * 当前打开的记录与 URL query 的双向同步，配合列表页预览弹窗使用。
 *
 * 分成两步，避免记录定位键在两处各持一份：
 * - `useActiveRecordInitial`：挂载时从地址栏读出初始键，供 hook 取到列表后自动打开匹配的那条；
 * - `useActiveRecordSync`：弹窗打开某条后把定位键写回地址栏，弹窗关着（null）时摘掉参数；
 *   回写只 replace，不压历史栈。
 *
 * 键的语义（记录 id / 笔记路径 / 文件名）由调用方决定，本 hook 不解读。
 */

import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';

import { buildQueryUrl } from '@/utils/route-query';

/** 挂载时从地址栏读初始记录键；缺参数或未启用时返回 null */
export const useActiveRecordInitial = (param?: string): string | null => {
  const [searchParams] = useSearchParams();

  return useState<string | null>(() => {
    if (param === undefined) {
      return null;
    }

    const raw = searchParams.get(param);

    return raw === null || raw === '' ? null : raw;
  })[0];
};

/** 把当前打开记录的键回写地址栏；null 时摘掉该参数；未启用参数时不写 */
export const useActiveRecordSync = (
  activeKey: string | null,
  param?: string,
): void => {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (param === undefined) {
      return;
    }

    const next = buildQueryUrl(
      location.pathname,
      location.search,
      param,
      activeKey ?? '',
    );

    if (next !== `${location.pathname}${location.search}`) {
      navigate(next, { replace: true });
    }
  }, [location.pathname, location.search, navigate, activeKey, param]);
};
