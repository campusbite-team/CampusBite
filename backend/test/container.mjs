import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { checkHealth, exerciseRelease } from './release.mjs';

const secret = () => randomBytes(32).toString('hex');
const project = 'campusbite-test-' + secret().slice(0, 12);
const revision = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout?.trim();
if (!/^[0-9a-f]{40}$/.test(revision ?? '')) throw new Error('Git checkout required');
const secrets = {
  TEST_DB_PASSWORD: secret(),
  JWT_ACCESS_SECRET: secret(),
  JWT_REFRESH_SECRET: secret(),
  STUDENT1_PASSWORD: secret(),
  SHOP1_PASSWORD: secret(),
};
function compose(...args) {
  const result = spawnSync(
    'docker',
    ['compose', '--project-name', project, '--file', 'deploy/compose.test.yaml', ...args],
    {
      encoding: 'utf8',
      env: { ...process.env, ...secrets, TEST_REVISION: revision, COMPOSE_DISABLE_ENV_FILE: '1' },
      stdio: args[0] === 'build' ? 'inherit' : 'pipe',
    },
  );
  if (result.status !== 0) throw new Error('Docker Compose failed at ' + args[0]);
  return result.stdout;
}

function apiOrigin() {
  const address = compose('port', 'api', '8080').trim();
  if (!/^127\.0\.0\.1:\d+$/.test(address)) throw new Error('Non-local test port');
  return 'http://' + address;
}

async function expectHealth(origin, ready, stage) {
  let reason;
  for (let i = 0; i < 30; i++) {
    try {
      await checkHealth(origin, revision, ready);
      return;
    } catch (error) {
      reason = error.cause?.code ?? error.name;
      await wait(1000);
    }
  }
  throw new Error(stage + ' expected health ' + (ready ? 200 : 503) + ' (' + reason + ')');
}

try {
  compose('build', 'api');
  compose('up', '-d', '--no-build');
  const origin = apiOrigin();
  await expectHealth(origin, true, 'Startup');
  const state = await exerciseRelease(origin, revision, secrets);
  console.log('PASS Docker migration, health, two roles, COD and 5 events for', revision);
  compose('stop', 'db');
  await expectHealth(origin, false, 'DB outage');
  console.log('PASS database unavailable returns 503 NOT_READY without connection details');
  compose('start', 'db');
  await expectHealth(origin, true, 'DB recovery');
  console.log('PASS existing API reconnects to PostgreSQL');
  compose('restart', 'api');
  // Docker may assign a new ephemeral host port when it restarts this same service.
  const restarted = apiOrigin();
  if (restarted !== origin) console.log('Docker reassigned the local API port');
  await expectHealth(restarted, true, 'API restart');
  await exerciseRelease(restarted, revision, secrets, { ...state, origin: restarted });
  console.log('PASS DB and API restarts preserve both receipts, history and dish availability');
  const logs = compose('logs', '--no-color', 'api');
  if (
    Object.values(secrets).some((value) => logs.includes(value)) ||
    /postgres(ql)?:\/\/|eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/.test(logs)
  )
    throw new Error('Sensitive content in release log');
  console.log('PASS no test credentials or JWTs in release logs');
} finally {
  // Only this run owns the project and its isolated database.
  compose('down', '--volumes', '--rmi', 'local');
}
