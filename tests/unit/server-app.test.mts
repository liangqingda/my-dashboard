import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { appNameFromCommand, appNameFromEnv } from '../../scripts/server/files/server-app.ts';

describe('server-app', () => {
  it('从 .app 包路径里认出应用名，取最外层那一个', () => {
    assert.equal(
      appNameFromCommand('/Applications/Safari.app/Contents/MacOS/Safari'),
      'Safari',
    );
    assert.equal(
      appNameFromCommand(
        '/Applications/Doubao.app/Contents/Helpers/Doubao Browser.app/Contents/XPCServices/AgentInfraService.xpc/Contents/MacOS/AgentInfraService',
      ),
      'Doubao',
    );
    assert.equal(
      appNameFromCommand('/System/Applications/Utilities/Terminal.app/Contents/MacOS/Terminal'),
      'Terminal',
    );
  });

  it('从环境标识认出宿主应用：豆包 / 终端 / iTerm / VS Code', () => {
    assert.equal(appNameFromEnv({ DOUBAO_OFFICE_APP_ID: '1' }), 'Doubao');
    assert.equal(appNameFromEnv({ TERM_PROGRAM: 'Apple_Terminal' }), 'Terminal');
    assert.equal(appNameFromEnv({ TERM_PROGRAM: 'iTerm.app' }), 'iTerm');
    assert.equal(appNameFromEnv({ TERM_PROGRAM: 'vscode' }), 'Visual Studio Code');
    assert.equal(
      appNameFromEnv({ __CFBundleIdentifier: 'com.microsoft.VSCode' }),
      'Visual Studio Code',
    );
    assert.equal(appNameFromEnv({}), null);
    assert.equal(appNameFromEnv({ TERM_PROGRAM: 'ghostty' }), null);
  });

  it('不在应用包里的进程给 null', () => {
    assert.equal(appNameFromCommand('/usr/bin/node vite --port 5199'), null);
    assert.equal(appNameFromCommand('/bin/zsh'), null);
    assert.equal(appNameFromCommand(''), null);
  });
});
