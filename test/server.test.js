'use strict';

const { before, after, beforeEach, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const babel = require('@babel/core');

process.env.NODE_ENV = 'test';

let app;
let server;
let url;
let db;
let queries = [];
let originals;
let initialQueries;

const root = path.resolve(__dirname, '..');

before(async () => {
  const { Sequelize } = require('sequelize');
  originals = Sequelize.prototype.query;
  Sequelize.prototype.query = async function (sql) {
    queries.push(sql);
    return [[], {}];
  };

  const filename = path.join(root, 'server', 'app.js');
  const { code } = babel.transformFileSync(filename, { root, filename });
  const mod = new Module(filename, module);
  mod.filename = filename;
  mod.paths = Module._nodeModulePaths(path.dirname(filename));
  mod._compile(code, filename);
  app = mod.exports;
  db = require('../server/models');
  initialQueries = [...queries];

  server = await new Promise(resolve => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  url = 'http://127.0.0.1:' + server.address().port;
});

after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  if (db) await db.sequelize.close();
  if (originals) require('sequelize').Sequelize.prototype.query = originals;
});

beforeEach(() => {
  queries = [];
});

test('loads task and employee models', () => {
  assert.equal(db.task.getTableName(), 'tasks');
  assert.equal(db.employee.getTableName(), 'employees');
  const task = db.task.build({ title: 'Cook', priority: 1 });
  assert.equal(task.title, 'Cook');
});

test('models do not issue queries when the app is imported', () => {
  assert.deepEqual(initialQueries, []);
});

test('GET / returns the server greeting', async () => {
  const res = await fetch(url + '/');
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { msg: 'Hello Boo' });
});

for (const [route, text] of [['/task', 'welcome to tasks'], ['/employee', 'welcome to employees']]) {
  test('GET ' + route + ' renders its view with CORS headers', async () => {
    const res = await fetch(url + route, { headers: { Origin: 'http://localhost:3000' } });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('access-control-allow-origin'), '*');
    assert.match(await res.text(), new RegExp(text));
  });
}

test('parses URL-encoded request bodies', async () => {
  app.post('/test-body', (req, res) => res.json(req.body));
  const res = await fetch(url + '/test-body', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'title=Cook'
  });
  assert.deepEqual(await res.json(), { title: 'Cook' });
});

test('migrations define both database tables', async () => {
  const dir = path.join(root, 'server', 'migrations');
  const created = [];
  for (const file of fs.readdirSync(dir).sort()) {
    await require(path.join(dir, file)).up({
      createTable(name, columns) {
        created.push({ name, columns: Object.keys(columns) });
      }
    }, db.Sequelize);
  }
  assert.deepEqual(created.map(t => t.name), ['tasks', 'employees']);
  for (const table of created) {
    const model = table.name === 'tasks' ? db.task : db.employee;
    assert.deepEqual(table.columns.sort(), Object.keys(model.rawAttributes).sort());
  }
});
