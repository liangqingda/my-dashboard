import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { appNameFromCommand } from '../../scripts/vite/server-app.ts';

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

  it('不在应用包里的进程给 null', () => {
    assert.equal(appNameFromCommand('/usr/bin/node vite --port 5199'), null);
    assert.equal(appNameFromCommand('/bin/zsh'), null);
    assert.equal(appNameFromCommand(''), null);
  });
});
