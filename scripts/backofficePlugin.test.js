import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanCommitMessage, isTrustedRequest } from './backofficePlugin.js';

const request = (headers, method = 'POST') => ({
  method,
  headers: { host: 'localhost:5173', 'x-wisemama-backoffice': '1', ...headers },
});

test('back office: only same-origin requests from this computer are trusted', () => {
  assert.equal(isTrustedRequest(request({})), true);
  assert.equal(isTrustedRequest(request({ origin: 'http://localhost:5173', 'sec-fetch-site': 'same-origin' })), true);
  assert.equal(isTrustedRequest(request({ host: '127.0.0.1:5173' }, 'GET')), true);

  assert.equal(isTrustedRequest(request({ 'x-wisemama-backoffice': undefined })), false, 'header required');
  assert.equal(isTrustedRequest(request({ host: 'abc.ngrok-free.app' })), false, 'tunnel refused');
  assert.equal(isTrustedRequest(request({ host: '192.168.1.20:5173' })), false, 'local network refused');
  assert.equal(isTrustedRequest(request({ origin: 'https://evil.example' })), false);
  assert.equal(isTrustedRequest(request({ origin: 'http://localhost:9999' })), false, 'other local port');
  assert.equal(isTrustedRequest(request({ 'sec-fetch-site': 'cross-site' })), false);
  assert.equal(isTrustedRequest(request({}, 'DELETE')), false);
});

test('back office: commit message is one clean line with a default', () => {
  assert.equal(cleanCommitMessage('  Pack\n animaux  '), 'Pack animaux');
  assert.equal(cleanCommitMessage(''), 'Contenu : mise à jour des packs');
  assert.equal(cleanCommitMessage('x'.repeat(300)).length, 200);
});
