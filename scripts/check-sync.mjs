// Runs before every deploy. Edits made in the dashboard are saved on GitHub, so
// deploying from a folder that does not have them yet would undo them on the live site.
import { execSync } from 'node:child_process';

const git = cmd => execSync(`git ${cmd}`, { stdio: ['ignore', 'pipe', 'inherit'] }).toString().trim();
git('fetch origin main');
const behind = Number(git('rev-list --count HEAD..origin/main'));
if (behind > 0) {
  console.error(`\nStopped: GitHub has ${behind} newer change(s), probably from the dashboard.\nRun "git pull origin main" first, then deploy again.\n`);
  process.exit(1);
}
