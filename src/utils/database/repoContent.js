/**
 * Back office: talks to the local server (scripts/backofficePlugin.js) that
 * writes the published content files and commits them. Only works with
 * `npm run backoffice`; every call rejects with a French message otherwise.
 */

const BASE = '/__backoffice';

async function call(action, body) {
  let response;
  try {
    response = await fetch(`${BASE}/${action}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', 'x-wisemama-backoffice': '1' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('Serveur local injoignable : lance « npm run backoffice ».');
  }
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    // handled below
  }
  if (!response.ok || !payload) {
    throw new Error(payload?.error || `Le serveur local a répondu ${response.status}.`);
  }
  return payload;
}

// -> { written: [paths] }
export function saveToRepo(changeset) {
  return call('save', { changeset });
}

// -> { branch, changes: [{ status, path }] }
export function getRepoStatus() {
  return call('status');
}

// -> { committed, branch, commit?, files? }
export function publishRepo(message) {
  return call('publish', { message });
}
