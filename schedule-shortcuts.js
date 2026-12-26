(() => {
  'use strict';
  let active = null, statusTimer;
  const english = () => window.ScheduleLanguage?.getLanguage?.() === 'en';
  const t = (zh, en) => english() ? en : zh;
  const panel = document.createElement('div');
  panel.id = 'schedule-link-help'; panel.className = 'schedule-link-help'; panel.hidden = true;
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Link actions');
  const status = document.createElement('div');
  status.className = 'schedule-shortcut-status'; status.setAttribute('role', 'status');
  document.body.append(panel, status);

  function notify(message) {
    clearTimeout(statusTimer);
    status.textContent = message;
    statusTimer = setTimeout(() => { status.textContent = ''; }, 2600);
  }

  function position() {
    if (!active || panel.hidden) return;
    const r = active.link.getBoundingClientRect(), p = panel.getBoundingClientRect();
    if (!r.width || !r.height) { hide(); return; }
    panel.style.left = Math.max(8, Math.min(r.left, innerWidth - p.width - 8)) + 'px';
    panel.style.top = (r.bottom + p.height + 12 < innerHeight ? r.bottom + 8 : Math.max(8, r.top - p.height - 8)) + 'px';
  }

  function hide() {
    panel.hidden = true;
    if (active) active.link.setAttribute('aria-expanded', 'false');
    active = null;
  }

  async function copy(which) {
    if (active?.kind !== 'credentials') return;
    const value = active.values[which];
    try {
      await navigator.clipboard.writeText(value);
      notify(t(which === 'account' ? '帳號已複製' : '密碼已複製', which === 'account' ? 'Account copied' : 'Password copied'));
    } catch {
      notify(t('無法存取剪貼簿，請選取欄位文字後手動複製。', 'Clipboard unavailable. Select the field text and copy manually.'));
    }
  }

  function renderCredentials() {
    if (active?.kind !== 'credentials') return;
    const info = active;
    panel.replaceChildren();

    const header = document.createElement('div');
    header.className = 'schedule-link-help__header';
    const title = document.createElement('strong');
    title.textContent = info.name();
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'schedule-link-help__close';
    closeBtn.textContent = '×';
    closeBtn.title = t('關閉（Esc）', 'Close (Esc)');
    closeBtn.setAttribute('aria-label', t('關閉', 'Close'));
    closeBtn.onclick = hide;
    header.append(title, closeBtn);
    panel.append(header);

    for (const [key, label, shortcut] of [
      ['account', t('帳號', 'Account'), 'Alt+U'],
      ['password', t('密碼', 'Password'), 'Alt+P']
    ]) {
      const row = document.createElement('div');
      row.className = 'schedule-link-help__row';
      const field = document.createElement('label');
      field.textContent = label;
      const value = document.createElement('input');
      value.readOnly = true;
      value.value = info.values[key];
      value.setAttribute('aria-label', label);
      field.append(value);
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.textContent = t('複製', 'Copy');
      copyBtn.title = t(`複製${label}（${shortcut}）`, `Copy ${label} (${shortcut})`);
      copyBtn.onclick = () => copy(key);
      row.append(field, copyBtn);
      panel.append(row);
    }
    position();
  }

  function showCredentials(info) {
    if (active === info && !panel.hidden) { hide(); return; }
    if (active && active !== info) active.link.setAttribute('aria-expanded', 'false');
    active = info;
    info.link.setAttribute('aria-expanded', 'true');
    panel.hidden = false;
    renderCredentials();
  }

  const refreshers = [];
  function refreshAllTitles() {
    refreshers.forEach(fn => fn());
    if (active?.kind === 'credentials' && !panel.hidden) renderCredentials();
  }

  function updateSocialTitles() {
    document.querySelectorAll('.social-sidebar a').forEach(link => {
      const name = link.getAttribute('aria-label') || link.querySelector('img')?.alt || link.title || 'Social';
      link.setAttribute('aria-label', name);
      link.title = t(`${name}（按住拖曳可排序）`, `${name} (hold & drag to reorder)`);
      link.dataset.shortcutReady = 'true';
    });
  }
  updateSocialTitles();
  refreshers.push(updateSocialTitles);
  document.addEventListener('schedule:links-updated', updateSocialTitles);

  const music = document.querySelector('#music-service-link');
  if (music) {
    const services = {
      spotify: { name: 'Spotify', url: 'https://open.spotify.com/', icon: 'assets/social-icons/spotify.svg?v=2' },
      youtube: { name: 'YouTube Music', url: 'https://music.youtube.com/', icon: 'assets/social-icons/youtubemusic.svg?v=2' }
    };
    let selected = 'spotify';
    try { if (localStorage.getItem('scheduleMusicServiceV1') === 'youtube') selected = 'youtube'; } catch {}
    const updateMusicTitle = () => {
      const current = services[selected].name;
      const other = services[selected === 'spotify' ? 'youtube' : 'spotify'].name;
      music.title = t(`${current}（Ctrl＋右鍵切換 ${other}）`, `${current} (Ctrl + right-click to switch to ${other})`);
      if (musicAction) {
        const label = t(`切換至 ${other}`, `Switch to ${other}`);
        musicAction.title = label;
        musicAction.setAttribute('aria-label', label);
      }
    };
    let musicAction = null;
    const apply = () => {
      const service = services[selected];
      delete music.dataset.googleAccountOriginalHref;
      music.href = service.url;
      music.querySelector('span').textContent = service.name;
      window.ScheduleIcons.assign(music.querySelector('img'), service.icon, service.url);
      music.setAttribute('aria-label', service.name);
      updateMusicTitle();
      document.dispatchEvent(new CustomEvent('schedule:links-updated', { detail: { root: music.parentElement } }));
    };
    const toggleMusic = () => {
      selected = selected === 'spotify' ? 'youtube' : 'spotify';
      apply();
      try { localStorage.setItem('scheduleMusicServiceV1', selected); } catch {}
      notify(t('已切換至 ', 'Switched to ') + services[selected].name);
    };
    music.dataset.shortcutReady = 'true';
    musicAction = document.createElement('button');
    musicAction.type = 'button';
    musicAction.className = 'schedule-link-action';
    musicAction.textContent = '⇄';
    musicAction.onclick = toggleMusic;
    music.after(musicAction);
    apply();
    refreshers.push(updateMusicTitle);
    music.addEventListener('contextmenu', e => {
      if (e.ctrlKey || e.metaKey) { e.preventDefault(); e.stopPropagation(); toggleMusic(); }
    });
    music.addEventListener('keydown', e => {
      if (e.altKey && e.key.toLowerCase() === 's') { e.preventDefault(); toggleMusic(); }
    });
  }

  const graph = document.querySelector('#graphing-calculator-link');
  if (graph) {
    let graphAction = null;
    const updateGraphTitle = () => {
      const isDesmos = graph.dataset.graphingCalculator === 'desmos';
      const current = isDesmos ? 'Desmos' : 'GeoGebra';
      const other = isDesmos ? 'GeoGebra' : 'Desmos';
      graph.title = t(`${current}（Ctrl＋右鍵切換 ${other}）`, `${current} (Ctrl + right-click to switch to ${other})`);
      if (graphAction) {
        const label = t(`切換至 ${other}`, `Switch to ${other}`);
        graphAction.title = label;
        graphAction.setAttribute('aria-label', label);
      }
    };
    const toggleGraph = () => {
      graph.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, ctrlKey: true }));
    };
    graph.dataset.shortcutReady = 'true';
    graphAction = document.createElement('button');
    graphAction.type = 'button';
    graphAction.className = 'schedule-link-action';
    graphAction.textContent = '⇄';
    graphAction.onclick = toggleGraph;
    graph.after(graphAction);
    updateGraphTitle();
    document.addEventListener('DOMContentLoaded', updateGraphTitle);
    refreshers.push(updateGraphTitle);
    graph.addEventListener('contextmenu', e => {
      if (e.ctrlKey || e.metaKey) {
        updateGraphTitle();
        notify(t('已切換至 ', 'Switched to ') + (graph.dataset.graphingCalculator === 'desmos' ? 'Desmos' : 'GeoGebra'));
      }
    });
    graph.addEventListener('keydown', e => {
      if (e.altKey && e.key.toLowerCase() === 's') { e.preventDefault(); toggleGraph(); }
    });
  }

  const club = document.querySelector('#auto-club-link');
  if (club) {
    const match = (club.title || '').match(/帳號：([^；]+)；密碼：(.+)/);
    if (match) {
      const info = { link: club, kind: 'credentials', name: () => 'Auto Club', values: { account: match[1], password: match[2] } };
      let clubAction = null;
      const updateClubTitle = () => {
        club.title = t(
          `Auto Club｜帳號：${info.values.account}；密碼：${info.values.password}（Ctrl＋右鍵快速複製）`,
          `Auto Club | Account: ${info.values.account}; Password: ${info.values.password} (Ctrl + right-click to copy)`
        );
        if (clubAction) {
          const label = t('複製 Auto Club 帳密', 'Copy Auto Club credentials');
          clubAction.title = label;
          clubAction.setAttribute('aria-label', label);
        }
      };
      club.dataset.shortcutReady = 'true';
      club.setAttribute('aria-controls', panel.id);
      club.setAttribute('aria-expanded', 'false');
      clubAction = document.createElement('button');
      clubAction.type = 'button';
      clubAction.className = 'schedule-link-action';
      clubAction.textContent = 'ⓘ';
      clubAction.onclick = () => showCredentials(info);
      club.after(clubAction);
      updateClubTitle();
      refreshers.push(updateClubTitle);
      club.addEventListener('contextmenu', e => {
        if (e.ctrlKey || e.metaKey) { e.preventDefault(); e.stopPropagation(); showCredentials(info); }
      });
    }
  }

  document.addEventListener('pointerdown', e => {
    if (!panel.hidden && !panel.contains(e.target) && !e.target.closest('[data-shortcut-ready],.schedule-link-action')) hide();
  }, true);

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !panel.hidden) { hide(); return; }
    if (active?.kind !== 'credentials' || panel.hidden || !e.altKey || e.ctrlKey || e.metaKey || e.repeat || e.target.matches('input,textarea,[contenteditable="true"]')) return;
    const key = e.key.toLowerCase();
    if (key === 'u' || key === 'p') { e.preventDefault(); copy(key === 'u' ? 'account' : 'password'); }
  });

  document.addEventListener('schedule:language-changed', refreshAllTitles);
  window.addEventListener('scroll', position, { passive: true, capture: true });
  window.addEventListener('resize', position);
})();
