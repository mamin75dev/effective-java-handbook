import 'reflect-metadata';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../dist/app.module.js';
import { marked } from 'marked';

const summary = [
  'Introduction.', '',
  '# 1. TABLE OF CONTENTS', '', '- [Chapter](#2-constructing-objects)', '',
  '# 2. Constructing objects', '', '## 1. Use factories', '',
  'See the [examples][examples].', '', '```java', 'public class Factory {}', '```', '',
  '### More examples', '', 'A second example.', '',
  '# 10. CONCURRENCY', '', '## 66. Synchronize shared state', '', 'Use a lock.', '',
  '[examples]: https://example.com/examples', '',
].join('\n');

const core = 'skills/effective-java-core/';
const concurrency = 'skills/effective-java-concurrency/';
const skills = {
  revision: 'a'.repeat(40),
  documents: {
    [core + 'SKILL.md']: '# Core skill\n\n## Checklist by item\n\n- 1: Prefer named construction.\n',
    [concurrency + 'SKILL.md']: '# Concurrency skill\n',
    ...Object.fromEntries(['shared-state', 'thread-pools', 'tasks-and-context', 'review-and-testing']
      .map(topic => [concurrency + 'references/' + topic + '.md', '# ' + topic + '\n'])),
  },
};

async function startApi(t, cache) {
  const directory = await mkdtemp(join(tmpdir(), 'effective-java-api-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  process.env.DATA_DIR = directory;
  process.env.REFRESH_MINUTES = '0';
  t.after(() => { delete process.env.DATA_DIR; delete process.env.REFRESH_MINUTES; });

  if (cache) await Promise.all([
    writeFile(join(directory, 'readme.json'), JSON.stringify({ markdown: summary, updatedAt: '2026-01-01T00:00:00.000Z' })),
    writeFile(join(directory, 'skills.json'), JSON.stringify(skills)),
  ]);
  const httpFetch = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (new URL(url).hostname === '127.0.0.1') return httpFetch(url, init);
    throw new Error('Simulated upstream outage');
  });
  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  t.after(() => app.close());
  await app.listen(0, '127.0.0.1');
  const origin = await app.getUrl();
  return path => httpFetch(origin + path);
}

test('REST serves portable documents and remains usable with cached data during an outage', async t => {
  const request = await startApi(t, true);
  const get = async path => {
    const response = await request(path);
    assert.equal(response.status, 200, path);
    return response.json();
  };
  assert.deepEqual(await get('/healthz'), { status: 'ok' });
  assert.deepEqual(await get('/readyz'), { status: 'ready' });
  const index = await get('/api/sheets');
  assert.deepEqual(index.chapters[0].anchors, ['1-use-factories', 'more-examples']);

  const { chapter } = await get('/api/sheets/2-constructing-objects');
  const [item] = chapter.items;
  assert.equal(item.heading, undefined);
  assert.match(item.body.markdown, /public class Factory/);
  assert.match(marked.parse(item.body.markdown), /href="https:\/\/example.com\/examples"/);
  assert.deepEqual(item.body.headings, [{ id: 'more-examples', text: 'More examples' }]);
  assert.match(item.companion.checklist.markdown, /named construction/);
  assert.equal((await get('/api/sheets/10-concurrency')).chapter.companion.topics.length, 4);
  assert.equal((await get('/api/skills')).skills.length, 2);
  assert.match((await get('/api/overview')).intro.markdown, /Introduction/);
  assert.equal((await get('/api/search?q=named+construction')).results[0].id, item.id);
  assert.equal((await request('/api/search?q=')).status, 400);
  assert.equal((await request('/api/sheets/missing')).status, 404);
  assert.equal((await request('/')).status, 404);
});

test('liveness and readiness are distinct when GitHub and the cache are unavailable', async t => {
  const request = await startApi(t, false);
  assert.equal((await request('/healthz')).status, 200);
  assert.equal((await request('/readyz')).status, 503);
  assert.equal((await request('/api/sheets')).status, 503);
});
