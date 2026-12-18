import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';

import BuildUpdateNotice from '@/components/feedback/BuildUpdateNotice';
import PageLoading from '@/components/feedback/PageLoading';
import PreviewDockActionsProvider from '@/dock/preview-actions/provider';
import DockProvider from '@/dock/provider';
import BasicLayout from '@/layouts/BasicLayout';
import SettingsProvider from '@/settings/provider';
import { loadChunk } from '@/utils/chunk-load';

import NotFound from '@/pages/Errors/NotFound';

/*
 * 页面一律走 `loadChunk`：构建换了一版之后，旧标签页手里的 chunk 名单已经失效，
 * 加载失败时先整页重载一次拿新名单（不会无限刷），再失败才落到 BasicLayout 的兜底页。
 */
const EnglishNotes = lazy(() => loadChunk(() => import('@/pages/EnglishNotes')));
const EnglishKnowledgeBase = lazy(() =>
  loadChunk(() => import('@/pages/EnglishKnowledgeBase')),
);
const Services = lazy(() => loadChunk(() => import('@/pages/Services')));
const Files = lazy(() => loadChunk(() => import('@/pages/Files')));
const DatabasesPostgres = lazy(() =>
  loadChunk(() => import('@/pages/DatabasesPostgres')),
);
const TechNotes = lazy(() => loadChunk(() => import('@/pages/TechNotes')));
const TechStudy = lazy(() => loadChunk(() => import('@/pages/TechStudy')));
const GovJobNotes = lazy(() => loadChunk(() => import('@/pages/GovJobNotes')));

const App = () => (
  <BrowserRouter>
    <SettingsProvider>
      <PreviewDockActionsProvider>
        <DockProvider>
          <BasicLayout>
            <Suspense fallback={<PageLoading />}>
              <Routes>
                <Route element={<Navigate replace to="/services" />} path="/" />
                <Route element={<Services />} path="/services" />
                <Route element={<Files />} path="/files" />
                <Route
                  element={<DatabasesPostgres />}
                  path="/databases/postgres"
                />
                <Route element={<TechNotes />} path="/tech/notes" />
                <Route element={<TechStudy />} path="/tech/study" />
                <Route element={<GovJobNotes />} path="/gov-job/notes" />
                <Route element={<EnglishNotes />} path="/english/notes" />
                <Route
                  element={<EnglishKnowledgeBase />}
                  path="/english/knowledge-base"
                />
                <Route element={<NotFound />} path="*" />
              </Routes>
            </Suspense>
          </BasicLayout>
          <BuildUpdateNotice />
        </DockProvider>
      </PreviewDockActionsProvider>
    </SettingsProvider>
  </BrowserRouter>
);

export default App;
