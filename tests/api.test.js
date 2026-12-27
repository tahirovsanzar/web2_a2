const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

let directory, server, base;
before(async () => {
  directory = await fs.mkdtemp(path.join(os.tmpdir(), 'tasks-api-'));
  process.env.TASKS_FILE = path.join(directory, 'tasks.json');
  await fs.copyFile(path.join(__dirname, '../data/tasks.json'), process.env.TASKS_FILE);
  const app = require('../src/app');
  await new Promise(resolve => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  if (directory) await fs.rm(directory, { recursive: true, force: true });
  delete process.env.TASKS_FILE;
});

async function request(method, url, body) {
  const response = await fetch(base + url, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, headers: response.headers, body: text ? JSON.parse(text) : null };
}

test('info, list and status filter', async () => {
  const info = await request('GET', '/');
  assert.equal(info.body.variant, 0);
  assert.match(info.headers.get('x-request-id'), /^[0-9a-f-]{36}$/);
  const list = await request('GET', '/api/tasks');
  assert.equal(list.body.count, 5);
  const filtered = await request('GET', '/api/tasks?status=done');
  assert.equal(filtered.body.count, 1);
  assert.ok(filtered.body.data.every(task => task.status === 'done'));
});

test('create, read, replace, patch and delete', async () => {
  const created = await request('POST', '/api/tasks', { title: 'Test task', status: 'todo', description: 'Example' });
  assert.equal(created.status, 201);
  const url = created.headers.get('location');
  assert.equal(url, `/api/tasks/${created.body.data.id}`);
  assert.equal((await request('GET', url)).body.data.title, 'Test task');
  const replaced = await request('PUT', url, { title: 'Replaced', status: 'in-progress' });
  assert.equal(replaced.status, 200);
  assert.equal(replaced.body.data.description, undefined);
  const patched = await request('PATCH', url, { status: 'done' });
  assert.equal(patched.body.data.title, 'Replaced');
  assert.equal(patched.body.data.status, 'done');
  const deleted = await request('DELETE', url);
  assert.equal(deleted.status, 204);
  assert.equal(deleted.body, null);
  assert.equal((await request('GET', url)).status, 404);
});

test('validation and error responses', async () => {
  const invalid = await request('POST', '/api/tasks', { title: '', status: 'bad', dueDate: '2027-02-30' });
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.error.details.length, 3);
  assert.equal((await request('PUT', '/api/tasks/missing', {})).status, 400);
  assert.equal((await request('PATCH', '/api/tasks/missing', { status: 'done' })).status, 404);
  const malformed = await request('POST', '/api/tasks', '{');
  assert.equal(malformed.status, 400);
  assert.equal(malformed.body.error.message, 'Invalid JSON in request body');
  const method = await request('POST', '/api/tasks/missing', {});
  assert.equal(method.status, 405);
  assert.equal(method.headers.get('allow'), 'GET, PUT, PATCH, DELETE');
  assert.equal((await request('GET', '/unknown/path')).status, 404);
});

test('concurrent reads and writes preserve valid records', async () => {
  const results = await Promise.all(Array.from({ length: 12 }, async (_, index) => {
    const created = await request('POST', '/api/tasks', { title: `Concurrent ${index}`, status: 'todo' });
    assert.equal(created.status, 201);
    const list = await request('GET', '/api/tasks');
    const single = await request('GET', created.headers.get('location'));
    assert.equal(list.status, 200);
    assert.equal(single.status, 200);
    return created.headers.get('location');
  }));
  assert.equal((await request('GET', '/api/tasks')).body.count, 17);
  for (const url of results) assert.equal((await request('DELETE', url)).status, 204);
  assert.equal((await request('GET', '/api/tasks')).body.count, 5);
});
