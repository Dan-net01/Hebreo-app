'use strict';
const fs = require('node:fs/promises');

async function notify(env, request = fetch) {
  const {FCM_PROJECT: project, FCM_TOKEN: token, FCM_COUNT: count} = env;
  if (env.GITHUB_REPOSITORY !== 'Dan-net01/Hebreo-app' ||
      env.GITHUB_REF !== 'refs/heads/main' || !token ||
      !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project || '') ||
      !/^[1-9][0-9]{0,2}$/.test(count || '')) throw Error('Invalid FCM context');
  const message = {
    topic: 'alef-catalog-v1',
    data: {event: 'catalog-v1', count: String(count)},
    android: {priority: 'NORMAL', collapse_key: 'alef-catalog', ttl: '86400s'}
  };
  const url = 'https://fcm.googleapis.com/v1/projects/' + project + '/messages:send';
  const result = await request(url, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20000),
    headers: {Authorization: 'Bearer ' + token, 'Content-Type': 'application/json'},
    body: JSON.stringify({message})
  });
  if (!result.ok || !(await result.json()).name) throw Error('FCM failed: ' + result.status);
}

// Called only after the contents API acknowledges the signed catalog write.
async function signal(env, entries, result) {
  if (!entries.length || !env.GITHUB_OUTPUT) return;
  const receipt = await result.json();
  if (!result.ok || receipt.content?.path !== 'mobile-catalog.json' ||
      !/^[a-f0-9]{40}$/.test(receipt.commit?.sha || '')) throw Error('Missing catalog receipt');
  await fs.appendFile(env.GITHUB_OUTPUT, 'count=' + entries.length + '\n');
}
module.exports = {notify, signal};
if (require.main === module) notify(process.env);
