'use strict';

const { before, after, beforeEach, afterEach, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const webpack = require('webpack');
const config = require('../webpack.config');

let compiler;
let outDir;
let dom;
let sandbox;

before(async () => {
  outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'webpack-react-test-'));
  const buildConfig = { ...config };
  delete buildConfig.devServer;
  compiler = webpack({
    ...buildConfig,
    mode: 'development',
    devtool: false,
    cache: false,
    entry: {
      main: config.entry,
      components: path.resolve(__dirname, 'components-entry.js')
    },
    output: { ...config.output, path: outDir, filename: '[name].js' }
  });
  const stats = await new Promise((resolve, reject) => {
    compiler.run((err, result) => err ? reject(err) : resolve(result));
  });
  if (stats.hasErrors()) {
    throw new Error(stats.toString({ all: false, errors: true }));
  }
});

after(async () => {
  if (compiler) {
    await new Promise((resolve, reject) => compiler.close(err => err ? reject(err) : resolve()));
  }
  if (outDir) fs.rmSync(outDir, { recursive: true, force: true });
});

const bundle = name => fs.readFileSync(path.join(outDir, name), 'utf8');

const tick = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));

async function load(route = '/', fetchImpl) {
  const { JSDOM } = require('jsdom');
  const html = bundle('index.html');
  dom = new JSDOM(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, ''), {
    url: 'http://localhost:3000' + route,
    runScripts: 'outside-only',
    pretendToBeVisual: true
  });
  const requests = [];
  const logs = [];
  const errors = [];
  dom.window.fetch = async (url, options) => {
    requests.push({ url, options });
    if (fetchImpl) return fetchImpl(url, options);
    return { ok: true, status: 200, json: async () => ({ msg: 'Hello Boo' }) };
  };
  dom.window.console.log = (...args) => logs.push(args);
  dom.window.console.error = (...args) => errors.push(args);
  const timers = [];
  const realSetTimeout = dom.window.setTimeout.bind(dom.window);
  const realClearTimeout = dom.window.clearTimeout.bind(dom.window);
  dom.window.setTimeout = (fn, delay, ...args) => {
    if (delay === 5000) {
      const timer = { fn, cleared: false };
      timers.push(timer);
      return timer;
    }
    return realSetTimeout(fn, delay, ...args);
  };
  dom.window.clearTimeout = timer => {
    if (timer && typeof timer === 'object' && 'fn' in timer) {
      timer.cleared = true;
      return;
    }
    realClearTimeout(timer);
  };
  sandbox = { requests, logs, errors, timers };
  await tick(20);
}

beforeEach(() => {
  sandbox = undefined;
});

afterEach(() => {
  if (dom) dom.window.close();
  dom = undefined;
});

function runBundle() {
  const main = bundle('main.js');
  dom.window.eval(main);
}

test('generated HTML loads the bundle once and declares the document language', () => {
  const html = bundle('index.html');
  const { JSDOM } = require('jsdom');
  const page = new JSDOM(html);
  const scripts = [...page.window.document.querySelectorAll('script')];
  assert.equal(page.window.document.documentElement.lang, 'en');
  assert.equal(scripts.filter(s => s.getAttribute('src') === '/main.js').length, 1);
  assert.equal(page.window.document.querySelectorAll('link[rel="stylesheet"]').length, 0);
  page.window.close();
});

test('home page renders its sections and styled components', async () => {
  await load('/');
  runBundle();
  await tick(20);
  const app = dom.window.document.getElementById('app');
  for (const text of ['header', 'Login', 'main content', 'sidebar', 'Footer']) {
    assert.ok(app.textContent.includes(text), 'missing ' + text);
  }
  const footer = [...app.querySelectorAll('div')].find(el => el.textContent === 'Footer');
  assert.equal(dom.window.getComputedStyle(footer).height, '50px');
});

test('Login link navigates to the login page', async () => {
  await load('/');
  runBundle();
  await tick(20);
  const doc = dom.window.document;
  doc.querySelector('a[href="/login"]').dispatchEvent(
    new dom.window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })
  );
  await tick(20);
  assert.equal(dom.window.location.pathname, '/login');
  assert.equal(doc.getElementById('app').textContent.trim(), 'Login');
});

test('login and unknown routes render the expected content', async () => {
  await load('/login');
  runBundle();
  await tick(20);
  assert.equal(dom.window.document.getElementById('app').textContent.trim(), 'Login');
  dom.window.close();

  await load('/missing');
  runBundle();
  await tick(20);
  assert.equal(dom.window.document.getElementById('app').textContent, '');
});

test('app requests the server after five seconds', async () => {
  await load('/');
  runBundle();
  await tick(20);
  assert.equal(sandbox.requests.length, 0);
  assert.equal(sandbox.timers.length, 1);
  sandbox.timers[0].fn();
  await tick(20);
  assert.equal(sandbox.requests.length, 1);
  assert.equal(sandbox.requests[0].url, 'http://localhost:8080/');
  assert.equal(sandbox.requests[0].options, undefined);
  assert.equal(sandbox.logs.length, 1);
  assert.equal(sandbox.logs[0][0].res.msg, 'Hello Boo');
});

test('app logs a server or network failure', async () => {
  await load('/', async () => ({ ok: false, status: 500 }));
  runBundle();
  await tick(20);
  sandbox.timers[0].fn();
  await tick(20);
  assert.equal(sandbox.errors.length, 1);
  assert.match(sandbox.errors[0][1].message, /500/);
});

test('unmounting the app clears its pending request', async () => {
  await load('/');
  const components = bundle('components.js');
  dom.window.eval(components);
  const c = dom.window.testComponents;
  const container = dom.window.document.getElementById('app');
  const root = c.createRoot(container);
  root.render(c.React.createElement(c.App));
  await tick(20);
  assert.equal(sandbox.timers.length, 1);
  root.unmount();
  await tick(20);
  assert.equal(sandbox.timers[0].cleared, true);
});
