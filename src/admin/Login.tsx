import { useState } from 'react';
import { ArrowUpRight, Lock } from 'lucide-react';
import { normalizeContent, type Content } from '@/shared/content';
import { readContent, verifyKey } from './github';
import { clearVault, hasVault, lockAway, unlock } from './vault';

export type Session = { token: string; content: Content; sha: string };

export default function Login({ onReady }: { onReady: (s: Session) => void }) {
  const [known, setKnown] = useState(hasVault);
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!known && password.length < 10) return setError('Use at least 10 characters for the password.');
    if (!known && password !== again) return setError('The two passwords do not match.');
    setBusy(true);
    try {
      const key = known ? await unlock(password) : token.trim();
      if (!key) { setError('That password is not right.'); return; }
      if (!known) await verifyKey(key);
      const { content, sha } = await readContent(key);
      if (!known) await lockAway(key, password);
      onReady({ token: key, content: normalizeContent(content), sha });
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }

  return (
    <main className="login">
      <form onSubmit={submit}>
        <Lock size={26} />
        <h1>{known ? 'Log in to your dashboard' : 'Set up your dashboard'}</h1>
        {!known && (
          <>
            <p>You do this once on each device. The dashboard saves to your GitHub repository, so it needs a key that can edit only that repository.</p>
            <ol>
              <li><a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">Create a key on GitHub<ArrowUpRight size={15} /></a></li>
              <li>Under “Repository access”, choose “Only select repositories” and pick <b>saad-fahim</b>.</li>
              <li>Under “Permissions”, add “Contents” and set it to <b>Read and write</b>.</li>
              <li>Generate it, copy it, and paste it here.</li>
            </ol>
            <label htmlFor="key">GitHub key</label>
            <input id="key" type="password" autoComplete="off" spellCheck={false} required value={token} onChange={e => setToken(e.target.value)} />
          </>
        )}
        <label htmlFor="password">{known ? 'Password' : 'Choose a dashboard password'}</label>
        <input id="password" type="password" autoComplete={known ? 'current-password' : 'new-password'} required autoFocus={known} value={password} onChange={e => setPassword(e.target.value)} />
        {!known && (
          <>
            <label htmlFor="again">Repeat the password</label>
            <input id="again" type="password" autoComplete="new-password" required value={again} onChange={e => setAgain(e.target.value)} />
          </>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary" disabled={busy}>{busy ? 'Checking' : known ? 'Log in' : 'Connect'}</button>
        {known
          ? <button type="button" className="text-btn" onClick={() => {
              if (confirm('Remove the saved key from this device? You will need a GitHub key to set the dashboard up again.')) { clearVault(); setKnown(false); setPassword(''); setError(''); }
            }}>Forgot the password, or need a new key?</button>
          : <p className="fine">The key is encrypted with your password and stays in this browser.</p>}
      </form>
    </main>
  );
}
