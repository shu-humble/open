const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function setup(lang = 'zh') {
  class Node {
    constructor(tag = 'div') {
      this.tag = tag;
      this.children = [];
      this.dataset = {};
      this.style = {};
      this.attrs = {};
      this.events = {};
      this.hidden = false;
      this.title = '';
    }
    append(...items) { this.children.push(...items); }
    replaceChildren() { this.children = []; }
    setAttribute(k, v) { this.attrs[k] = v; if (k === 'title') this.title = v; }
    getAttribute(k) { return k === 'title' ? this.title : this.attrs[k]; }
    removeAttribute(k) { delete this.attrs[k]; if (k === 'title') this.title = ''; }
    addEventListener(k, fn) { (this.events[k] ??= []).push(fn); }
    fire(k, e = {}) { for (const fn of this.events[k] || []) fn(e); }
    dispatchEvent(e) { this.fire(e.type, e); }
    after(node) { this.action = node; }
    matches() { return false; }
    contains() { return false; }
    getBoundingClientRect() { return { left: 20, top: 20, bottom: 40, width: 100, height: 20 }; }
    querySelector(s) { return s === 'span' ? this.label : this.image; }
  }

  let currentLang = lang;
  const document = new Node(), body = new Node();
  const music = new Node('a'), graph = new Node('a'), club = new Node('a'), socialLink = new Node('a');
  music.image = new Node('img'); music.label = new Node('span');
  graph.dataset.graphingCalculator = 'geogebra';
  graph.addEventListener('contextmenu', e => {
    if (!e.ctrlKey && !e.metaKey) return;
    graph.dataset.graphingCalculator = graph.dataset.graphingCalculator === 'desmos' ? 'geogebra' : 'desmos';
  });
  club.title = '帳號：sample-account；密碼：sample-password';
  socialLink.setAttribute('aria-label', 'Gmail');
  socialLink.title = 'Gmail';

  document.body = body;
  document.createElement = tag => new Node(tag);
  document.querySelectorAll = s => s === '.social-sidebar a' ? [socialLink] : [];
  document.querySelector = s => s === '#music-service-link' ? music : s === '#graphing-calculator-link' ? graph : s === '#auto-club-link' ? club : null;
  document.dispatchEvent = e => document.fire(e.type, e);

  const store = new Map(), written = [], window = new Node();
  window.ScheduleIcons = { assign() {} };
  window.ScheduleLanguage = { getLanguage: () => currentLang };

  const ctx = {
    document,
    window,
    innerWidth: 1280,
    innerHeight: 800,
    localStorage: { getItem: k => store.get(k), setItem: (k, v) => store.set(k, v) },
    navigator: { clipboard: { writeText: async v => written.push(v) } },
    setTimeout: () => 1,
    clearTimeout() {},
    CustomEvent: class { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } },
    MouseEvent: class { constructor(type, init = {}) { this.type = type; Object.assign(this, init); } }
  };

  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../schedule-shortcuts.js'), 'utf8'), ctx);
  const panel = body.children[0], status = body.children[1];
  const key = (k, extra = {}) => document.fire('keydown', { key: k, altKey: true, target: { matches: () => false }, preventDefault() {}, ...extra });
  const setLang = next => { currentLang = next; document.dispatchEvent({ type: 'schedule:language-changed' }); };
  return { document, music, graph, club, socialLink, ctx, panel, status, key, written, store, setLang };
}

test('hints live in HTML title attributes and hover does not open any popup', () => {
  const s = setup();
  assert.match(s.socialLink.title, /Gmail.*按住拖曳/);
  assert.match(s.music.title, /Spotify.*Ctrl＋右鍵切換 YT Music/);
  assert.match(s.graph.title, /GeoGebra.*Ctrl＋右鍵切換 Desmos/);
  assert.match(s.club.title, /帳號：sample-account；密碼：sample-password/);

  s.socialLink.fire('pointerenter', { pointerType: 'mouse' });
  s.music.fire('pointerenter', { pointerType: 'mouse' });
  s.club.fire('pointerenter', { pointerType: 'mouse' });
  assert.equal(s.panel.hidden, true);

  s.setLang('en');
  assert.match(s.socialLink.title, /Gmail \(hold & drag to reorder\)/);
  assert.match(s.music.title, /Spotify \(Ctrl \+ right-click to switch to YT Music\)/);
  assert.match(s.club.title, /Account: sample-account; Password: sample-password/);
});

test('music and calculator switch via Ctrl-right-click, Alt+S, or touch button and update title', () => {
  const s = setup();
  let prevented = false, stopped = false;
  s.music.fire('contextmenu', { ctrlKey: true, preventDefault() { prevented = true; }, stopPropagation() { stopped = true; } });
  assert.ok(prevented && stopped);
  assert.equal(s.music.href, 'https://music.youtube.com/');
  assert.equal(s.store.get('scheduleMusicServiceV1'), 'youtube');
  assert.equal(s.music.label.textContent, 'YT Music');
  assert.match(s.music.title, /YT Music.*Spotify/);

  s.music.dataset.googleAccountOriginalHref = 'https://music.youtube.com/';
  s.music.action.onclick();
  assert.equal(s.music.href, 'https://open.spotify.com/');
  assert.equal(s.music.dataset.googleAccountOriginalHref, undefined);
  assert.equal(s.panel.hidden, true);

  s.music.fire('contextmenu', { ctrlKey: false, metaKey: false });
  assert.equal(s.music.href, 'https://open.spotify.com/');

  s.graph.action.onclick();
  assert.equal(s.graph.dataset.graphingCalculator, 'desmos');
  assert.match(s.graph.title, /Desmos.*GeoGebra/);
});

test('Auto Club credential shortcuts work only when popover is explicitly opened', async () => {
  const s = setup();
  s.key('u');
  assert.equal(s.written.length, 0);

  s.club.fire('contextmenu', { ctrlKey: true, preventDefault() {}, stopPropagation() {} });
  assert.equal(s.panel.hidden, false);
  s.key('u');
  s.key('p');
  await Promise.resolve();
  assert.deepEqual(s.written, ['sample-account', 'sample-password']);

  s.key('u', { target: { matches: () => true } });
  assert.equal(s.written.length, 2);

  s.document.fire('keydown', { key: 'Escape' });
  assert.equal(s.panel.hidden, true);
  s.key('p');
  assert.equal(s.written.length, 2);
});

test('clipboard failure reports manual copy without claiming success', async () => {
  const s = setup();
  s.ctx.navigator.clipboard.writeText = async () => { throw Error('denied'); };
  s.club.action.onclick();
  s.key('p');
  await new Promise(setImmediate);
  assert.match(s.status.textContent, /手動複製/);
  assert.doesNotMatch(s.status.textContent, /已複製/);
});

test('social sidebar SVGs use unified 64x64 colored badge style and YT Music keeps its circular icon', () => {
  const dir = path.join(__dirname, '../assets/social-icons');
  const svgs = fs.readdirSync(dir).filter(name => name.endsWith('.svg'));
  assert.equal(svgs.length, 18);
  for (const file of svgs) {
    const svg = fs.readFileSync(path.join(dir, file), 'utf8');
    assert.doesNotMatch(svg, /#263b4a/i, `${file} still uses monochrome fill`);
    if (file === 'youtubemusic.svg') {
      assert.match(svg, /viewBox="0 0 24 24"/);
      assert.match(svg, /#FF0000/i);
    } else {
      assert.match(svg, /viewBox="0 0 64 64"/, `${file} should share unified 64x64 badge viewBox`);
      assert.match(svg, /rx="14"/, `${file} should have rounded-square badge frame`);
    }
  }
});
