import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';

import BuildUpdateNotice from '@/components/feedback/BuildUpdateNotice';
import PageLoading from '@/components/feedback/PageLoading';
import StaleChunkNotice from '@/components/feedback/StaleChunkNotice';
import PreviewShelfActionsProvider from '@/shelf/preview-actions/provider';
import ShelfProvider from '@/shelf/provider';
import BasicLayout from '@/layouts/BasicLayout';
import SettingsProvider from '@/settings/provider';
import { loadChunk } from '@/utils/chunk-load';

import NotFound from '@/pages/Errors/NotFound';

/*
 * 页面一律走 `loadChunk`：构建换了一版之后，旧标签页手里的 chunk 名单已经失效，
 * 加载失败时先整页重载一次拿新名单（不会无限刷），再失败才落到 BasicLayout 的兜底页。
 */
const EnglishReviewNotes = lazy(() =>
  loadChunk(() => import('@/pages/EnglishReviewNotes')),
);
const EnglishGrammar = lazy(() =>
  loadChunk(() => import('@/pages/EnglishGrammar')),
);
const EnglishKnowledgeBase = lazy(() =>
  loadChunk(() => import('@/pages/EnglishKnowledgeBase')),
);
const Services = lazy(() => loadChunk(() => import('@/pages/Services')));
const Files = lazy(() => loadChunk(() => import('@/pages/Files')));
const ShelfPage = lazy(() => loadChunk(() => import('@/pages/Shelf')));
const DatabasesPostgres = lazy(() =>
  loadChunk(() => import('@/pages/DatabasesPostgres')),
);
const TechStudy = lazy(() => loadChunk(() => import('@/pages/TechStudy')));
const TechSolutions = lazy(() =>
  loadChunk(() => import('@/pages/TechSolutions')),
);
const TechInterviews = lazy(() =>
  loadChunk(() => import('@/pages/TechInterviews')),
);
const TechFrontier = lazy(() =>
  loadChunk(() => import('@/pages/TechFrontier')),
);
const GovJobNotes = lazy(() => loadChunk(() => import('@/pages/GovJobNotes')));
const Tools = lazy(() => loadChunk(() => import('@/pages/Tools')));

const App = () => (
  <BrowserRouter>
    <SettingsProvider>
      <PreviewShelfActionsProvider>
        <ShelfProvider>
          <BasicLayout>
            <Suspense fallback={<PageLoading />}>
              <Routes>
                <Route element={<Navigate replace to="/services" />} path="/" />
                <Route element={<Services />} path="/services" />
                <Route element={<Files />} path="/files" />
                <Route element={<ShelfPage />} path="/shelf" />
                <Route element={<Tools />} path="/tools" />
                <Route
                  element={<DatabasesPostgres />}
                  path="/databases/postgres"
                />
                <Route element={<TechStudy />} path="/tech/study" />
                <Route element={<TechSolutions />} path="/tech/solutions" />
                <Route element={<TechInterviews />} path="/tech/interviews" />
                <Route element={<TechFrontier />} path="/tech/frontier" />
                <Route element={<GovJobNotes />} path="/gov-job/notes" />
                <Route
                  element={<EnglishReviewNotes />}
                  path="/english/review-notes"
                />
                <Route element={<EnglishGrammar />} path="/english/grammar" />
                <Route
                  element={<EnglishKnowledgeBase />}
                  path="/english/knowledge-base"
                />
                <Route element={<NotFound />} path="*" />
              </Routes>
            </Suspense>
          </BasicLayout>
          <BuildUpdateNotice />
          <StaleChunkNotice />
        </ShelfProvider>
      </PreviewShelfActionsProvider>
    </SettingsProvider>
  </BrowserRouter>
);

export default App;
