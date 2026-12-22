import { existsSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { exerciseRelease } from './release.mjs';

const [phase] = process.argv.slice(2);
const file = new URL('../.release-check.local.json', import.meta.url);
const { API_ORIGIN, EXPECTED_COMMIT } = process.env;

try {
  const url = new URL(API_ORIGIN);
  if (
    url.protocol !== 'https:' ||
    url.origin !== API_ORIGIN ||
    !/^[a-f0-9]{40}$/.test(EXPECTED_COMMIT ?? '') ||
    !['place', 'verify'].includes(phase)
  ) {
    throw new Error();
  }
  if (phase === 'place') {
    if (existsSync(file)) throw new Error('Pending verification');
    const state = await exerciseRelease(url.origin, EXPECTED_COMMIT, process.env);
    writeFileSync(file, JSON.stringify(state), { flag: 'wx', mode: 0o600 });
    console.log(
      'PASS HTTPS checkout and completion with both roles. Restart the service, then run verify.',
      EXPECTED_COMMIT,
    );
  } else {
    const state = JSON.parse(readFileSync(file, 'utf8'));
    // A corrupt checkpoint must never turn a read-only verification into a checkout.
    if (!state?.orderId || !state.receipt || !state.menu) throw new Error('Invalid snapshot');
    await exerciseRelease(url.origin, EXPECTED_COMMIT, process.env, state);
    unlinkSync(file);
    console.log('PASS HTTPS receipts, history and menu match after restart.', EXPECTED_COMMIT);
  }
} catch {
  console.error(
    'HTTPS check failed. Check phase, target, commit, health, credentials, fixtures and saved snapshot.',
  );
  process.exitCode = 1;
}
