import express from 'express';

import { build } from './build.ts';
import { databases } from './databases/db.ts';
import { englishNotes } from './english/english-notes.ts';
import { englishRecords } from './english/english-records.ts';
import { files } from './files/files.ts';
import { govJobNotes } from './gov-job/gov-job-notes.ts';
import { runtime } from './runtime.ts';
import { agentProxy } from './shared/agent-proxy.ts';
import { localAgent } from './shared/local-agent.ts';
import { techNotes } from './tech-notes/tech-notes.ts';
import { studyNotes } from './study/study-notes.ts';
import { tools } from './tools/tools.ts';

/** 创建本机 API，供独立 HTTP 宿主使用。 */
export const createApi = (root: string, mode: 'dev' | 'preview') => {
  const app = express();

  app.disable('x-powered-by');
  app.set('case sensitive routing', true);
  app.use(runtime(root, mode));
  app.use(build(root));
  app.use(localAgent(root));
  app.use(englishNotes(root));
  app.use(englishRecords(root));
  app.use(govJobNotes(root));
  app.use(techNotes(root));
  app.use(studyNotes(root, 'study'));
  app.use(studyNotes(root, 'grammar'));
  app.use(files(root));
  app.use(databases());
  app.use(tools(root));
  app.use(agentProxy());

  return app;
};
