/** The dashboard saves by committing to this repository. */
export const REPO = { owner: 'Saad00SD', name: 'saad-fahim', source: 'main', live: 'gh-pages' };
const API = `https://api.github.com/repos/${REPO.owner}/${REPO.name}`;
const CONTENT = 'content/content.json';

export class GitHubError extends Error {
  constructor(message: string, public status = 0) { super(message); }
}

async function call(token: string, path: string, init: { method?: string; body?: unknown } = {}) {
  let res: Response;
  try {
    res = await fetch(API + path, {
      method: init.method ?? 'GET',
      cache: 'no-store',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
  } catch { throw new GitHubError('Could not reach GitHub. Check your connection and try again.'); }
  if (res.ok) return res.json();
  const messages: Record<number, string> = {
    401: 'GitHub rejected this key. It may have expired. Create a new one and connect again.',
    403: 'GitHub refused the change. Check that the key has “Contents: Read and write” for this repository.',
    404: 'Not found on GitHub. Check that the key has access to the saad-fahim repository, and that the new site has been published once.',
    409: 'The site changed while saving. Try again.',
    422: 'The site changed while saving. Try again.',
  };
  throw new GitHubError(messages[res.status] ?? `GitHub returned an error (${res.status}). Try again in a minute.`, res.status);
}

const toBase64 = (bytes: Uint8Array) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromBase64 = (b64: string) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));

/** Confirms the key can write by storing a tiny unattached object, which GitHub later discards. */
export async function verifyKey(token: string) {
  await call(token, '/git/blobs', { method: 'POST', body: { content: 'dashboard connection check', encoding: 'utf-8' } });
}

export async function readContent(token: string): Promise<{ content: unknown; sha: string }> {
  const file = await call(token, `/contents/public/${CONTENT}?ref=${REPO.source}`);
  return { content: JSON.parse(fromBase64(file.content)), sha: file.sha };
}

async function commit(token: string, branch: string, prefix: string, entries: { path: string; sha: string }[], message: string) {
  const ref = await call(token, `/git/ref/heads/${branch}`);
  const parent = await call(token, `/git/commits/${ref.object.sha}`);
  const tree = await call(token, '/git/trees', {
    method: 'POST',
    body: { base_tree: parent.tree.sha, tree: entries.map(e => ({ path: prefix + e.path, mode: '100644', type: 'blob', sha: e.sha })) },
  });
  const made = await call(token, '/git/commits', { method: 'POST', body: { message, tree: tree.sha, parents: [ref.object.sha] } });
  await call(token, `/git/refs/heads/${branch}`, { method: 'PATCH', body: { sha: made.sha, force: false } });
}

/**
 * Saves to the source branch first, then to the branch GitHub Pages serves.
 * `onSaved` fires in between, so a retry after a half-finished publish is not mistaken for a conflict.
 */
export async function publish(
  token: string, content: unknown, uploads: Record<string, Blob>, baseSha: string, onSaved: (sha: string) => void,
) {
  const current = await call(token, `/contents/public/${CONTENT}?ref=${REPO.source}`);
  if (current.sha !== baseSha) throw new GitHubError('The content was changed somewhere else since you logged in. Reload the dashboard to get the latest version, then make your edits again.', 409);

  const entries: { path: string; sha: string }[] = [];
  for (const [path, blob] of Object.entries(uploads)) {
    const made = await call(token, '/git/blobs', { method: 'POST', body: { content: toBase64(new Uint8Array(await blob.arrayBuffer())), encoding: 'base64' } });
    entries.push({ path, sha: made.sha });
  }
  const json = await call(token, '/git/blobs', { method: 'POST', body: { content: JSON.stringify(content, null, 2) + '\n', encoding: 'utf-8' } });
  entries.push({ path: CONTENT, sha: json.sha });

  await commit(token, REPO.source, 'public/', entries, 'Update portfolio content from dashboard');
  onSaved(json.sha);
  await commit(token, REPO.live, '', entries, 'Publish portfolio content from dashboard');
}

/** Waits for GitHub Pages to serve the version just published. */
export async function waitUntilLive(updatedAt: string, signal: AbortSignal): Promise<boolean> {
  for (let i = 0; i < 50 && !signal.aborted; i++) {
    await new Promise(r => setTimeout(r, i < 3 ? 8000 : 5000));
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}${CONTENT}?t=${Date.now()}`, { cache: 'no-store', signal });
      if (res.ok && (await res.json()).updatedAt === updatedAt) return true;
    } catch { /* keep waiting */ }
  }
  return false;
}
