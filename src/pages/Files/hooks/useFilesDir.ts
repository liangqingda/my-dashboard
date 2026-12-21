import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';
import { useLocation, useNavigate } from 'react-router';

import { useStoredState } from '@/hooks/useStoredState';
import { getErrorMessage } from '@/utils/error';
import { STRING_CODEC } from '@/utils/local-storage';
import { pickDirResult } from '@/utils/pick-dir';
import {
  buildQueryUrl,
  decodeQueryValue,
  readRawQueryParam,
} from '@/utils/route-query';

import {
  CURRENT_DIR_STORAGE_KEY,
  DIR_QUERY_PARAM,
  HOME_QUERY_VALUE,
} from '../constants';
import type { DirListing, UseFilesDirResult } from '../types';
import { fetchFileDir } from '../utils/files-api';

/**
 * 读取本机目录的子文件夹与文件列表。
 *
 * 地址栏 `dir` 是当前目录的**唯一来源**：切目录先写地址栏（`push`，后退可逐层回退），
 * 取数由目录变化驱动；前进 / 后退、手改地址栏同样跟着取数。地址栏没有 `dir` 时用首次
 * 回落出来的目录（本地记住的目录 → 收藏第一条 → 主目录），落定后补写进地址栏；回主目录
 * 在地址栏里写占位值 `~`，落定后换成真实路径。目录打不开（路径不在、盘已拔出）时地址栏
 * 退回上一个能打开的目录，页面与链接不互相矛盾。
 *
 * `refresh` 手动刷新（显示 loading），`reload` 静默同步，供页面标题栏的「刷新当前页面」。
 * 请求竞态由 requestId 收口：过期结果直接忽略。
 */
export const useFilesDir = (fallbackDir?: string | null): UseFilesDirResult => {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  /** 上次停留的目录存本地兜底：地址栏没带 `dir` 时用它，落定后同样补写进地址栏 */
  const [storedDir, setStoredDir] = useStoredState(
    CURRENT_DIR_STORAGE_KEY,
    STRING_CODEC,
  );

  const rawDir = readRawQueryParam(search, DIR_QUERY_PARAM);
  const urlDir = rawDir === null || rawDir === '' ? null : decodeQueryValue(rawDir);
  /** 地址栏没有目录时的回落目标：本地记住的目录 → 收藏第一条 → 主目录；只在挂载时定一次 */
  const [fallbackTarget] = useState(() => storedDir || fallbackDir || '');
  /** 要展示的目录：地址栏为准；主目录的占位值换成空串（取数时由中间件解析真实路径） */
  const targetDir = urlDir === HOME_QUERY_VALUE ? '' : urlDir ?? fallbackTarget;

  const [currentDir, setCurrentDir] = useState(targetDir);
  const [listing, setListing] = useState<DirListing | null>(null);
  /** 首次取数从 true 开始：硬刷新时先看到加载态，不是空列表或引导文案 */
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** 错误条标题：读目录与选目录是两种失败，别都写成「读取目录失败」 */
  const [errorTitle, setErrorTitle] = useState('读取目录失败');
  const [picking, setPicking] = useState(false);
  const requestId = useRef(0);
  /**
   * 已展示目录的最新值：失败回退与「点的是当前目录」的判断要读它，
   * 但不该进取数 effect 的依赖（否则每次落定都重取一遍）。
   */
  const currentDirRef = useRef(currentDir);

  /**
   * 把请求结果落到状态上；请求已过期时直接忽略。当前目录以成功扫描到的路径为准并记住，
   * 同时把地址栏对齐到这条路径（`replace`：落定不是一次用户导航，不该多出一条历史）。
   * 只在 `apply` 里写地址栏，而不是放进依赖 `currentDir` 的 effect——否则用户刚 push
   * 新目录、`currentDir` 还是旧目录时，会被这个 effect 立刻改回旧目录。
   */
  const apply = useCallback(
    (snapshot: DirListing, current: number) => {
      if (requestId.current !== current) {
        return;
      }

      currentDirRef.current = snapshot.path;
      setListing(snapshot);
      setCurrentDir(snapshot.path);
      setStoredDir(snapshot.path);
      setError(null);
      setLoading(false);
      navigate(
        buildQueryUrl(pathname, search, DIR_QUERY_PARAM, snapshot.path),
        { replace: true },
      );
    },
    [navigate, pathname, search, setStoredDir],
  );

  /** 记录这次请求失败；被主动取消的请求不算失败 */
  const fail = useCallback(
    (caught: unknown, current: number, title = '读取目录失败') => {
      if (requestId.current !== current) {
        return;
      }

      if (caught instanceof DOMException && caught.name === 'AbortError') {
        return;
      }

      setErrorTitle(title);
      setError(getErrorMessage(caught, title));
      setLoading(false);
    },
    [],
  );

  /** 跑一次取数；`dir` 为 null 时回落主目录；`showLoading` 控制是否切换整页 loading */
  const runFetch = useCallback(
    async (
      dir: string | null,
      current: number,
      showLoading: boolean,
      signal?: AbortSignal,
    ) => {
      if (showLoading) {
        setLoading(true);
      }

      setError(null);

      try {
        const snapshot = await fetchFileDir(dir, signal);

        apply(snapshot, current);
      } catch (caught) {
        fail(caught, current);
        throw caught;
      }
    },
    [apply, fail],
  );

  /**
   * 取地址栏指向的目录：首次进入、切目录、前进后退都走这一条。
   * 打不开时把地址栏退回上一个能打开的目录；首次进入还没有可退的目录就留在原处，
   * 由错误条给「重试」。
   */
  const requestDir = useEffectEvent((dir: string, signal: AbortSignal) => {
    const current = requestId.current + 1;

    requestId.current = current;

    void runFetch(dir || null, current, true, signal).catch(() => {
      const previous = currentDirRef.current;

      /* 被主动取消（已经切到别的目录）或已有更新的请求：都不该把地址栏改回去 */
      if (requestId.current !== current || signal.aborted) {
        return;
      }

      if (previous === '' || previous === dir) {
        return;
      }

      navigate(
        buildQueryUrl(pathname, search, DIR_QUERY_PARAM, previous),
        { replace: true },
      );
    });
  });

  /** 目录变化就取数：地址栏是唯一驱动源，前进 / 后退与手改地址栏都落在这一条上 */
  useEffect(() => {
    const controller = new AbortController();

    requestDir(targetDir, controller.signal);

    return () => {
      controller.abort();
      requestId.current += 1;
    };
  }, [targetDir]);

  /**
   * 切到指定目录；空路径回到主目录。地址栏先行（`push`，后退可逐层回退），取数由目录变化驱动——
   * 路径是否合法由中间件收口，打不开时 `requestDir` 会把地址栏退回上一个目录。
   * 与当前目录相同不动作：已经在这里，不该多出一条历史。
   */
  const openDir = useCallback(
    (dir: string) => {
      const target = dir.trim();

      if (target === currentDirRef.current) {
        return;
      }

      navigate(
        buildQueryUrl(
          pathname,
          search,
          DIR_QUERY_PARAM,
          target === '' ? HOME_QUERY_VALUE : target,
        ),
      );
    },
    [navigate, pathname, search],
  );

  /**
   * 调起系统目录选择框：选择框默认定位到当前目录，选中后走 `openDir` 打开；
   * 用户取消则保持当前目录，不报错。
   * 选择过程本身失败时记进页面错误条，重抛在这里吞掉，避免未处理的 Promise 拒绝。
   */
  const pickDir = useCallback(() => {
    setPicking(true);

    void pickDirResult(currentDir)
      .then((picked) => {
        setPicking(false);

        if ('path' in picked) {
          openDir(picked.path);
        }
      })
      .catch((caught: unknown) => {
        setPicking(false);
        fail(caught, requestId.current, '选择目录失败');
      });
  }, [currentDir, openDir, fail]);

  /** 手动刷新当前目录（显示 loading）；同上，失败由错误条收口 */
  const refresh = useCallback(() => {
    const current = requestId.current + 1;

    requestId.current = current;

    void runFetch(currentDir || null, current, true).catch(() => {
      /* fail 已把错误写进页面状态，这里不再向上抛 */
    });
  }, [currentDir, runFetch]);

  /**
   * 静默重新读取：不切换 loading，供页面刷新订阅。失败先记进页面错误条，再 rethrow
   * 让 `onPageRefresh` 的发起方弹出「刷新失败」；被主动取消的 AbortError 不算失败。
   */
  const reload = useCallback(async () => {
    const current = requestId.current + 1;

    requestId.current = current;

    try {
      await runFetch(currentDir || null, current, false);
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === 'AbortError') {
        return;
      }

      throw caught;
    }
  }, [currentDir, runFetch]);

  return {
    currentDir,
    error,
    errorTitle,
    listing,
    loading,
    openDir,
    pickDir,
    picking,
    refresh,
    reload,
  };
};
