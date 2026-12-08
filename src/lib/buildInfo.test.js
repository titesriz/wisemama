import test from 'node:test';
import assert from 'node:assert/strict';
import { describeBuild } from './buildInfo.js';

test('build info: environment, branch, short commit and build time', () => {
  const line = describeBuild({
    VITE_BUILD_COMMIT: 'e6b4ff3c0ffee1234567890',
    VITE_BUILD_REF: 'cloud-dev',
    VITE_BUILD_ENV: 'preview',
    VITE_BUILD_TIME: '2026-12-08T19:30:00Z',
  }, { timeZone: 'Europe/Paris' });
  assert.match(line, /^Préproduction · cloud-dev · e6b4ff3 · construite le 8 déc\. 2026/);
  assert.match(line, /20:30$/);
});

test('build info: production, and missing pieces left out', () => {
  assert.equal(describeBuild({ VITE_BUILD_COMMIT: 'abcdef123', VITE_BUILD_ENV: 'production' }), 'Production · abcdef1');
  assert.equal(describeBuild({ VITE_BUILD_COMMIT: 'abcdef123', VITE_BUILD_TIME: 'pas une date' }), 'Build · abcdef1');
});

test('build info: no commit means a local server', () => {
  assert.match(describeBuild({}), /^locale /);
  assert.match(describeBuild(), /^locale /);
});
