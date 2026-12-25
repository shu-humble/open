(() => {
  'use strict';
  const fine = matchMedia('(any-hover: hover) and (any-pointer: fine)');
  let input = fine.matches ? 'mouse' : 'touch';
  let active = null, closeTimer, statusTimer;
  const english = () => window.ScheduleLanguage?.getLanguage?.() === 'en';
  const t = (zh, en) => english() ? en : zh;
  const panel = document.createElement('div');
  panel.id = 'schedule-link-help'; panel.className = 'schedule-link-help'; panel.hidden = true;
  panel.setAttribute('role', 'region'); panel.setAttribute('aria-label', 'Link actions');
  const status = document.createElement('div');
  status.className = 'schedule-shortcut-status'; status.setAttribute('role', 'status');
  document.body.append(panel, status);
  function notify(message) { clearTimeout(statusTimer);status.textContent = message;statusTimer=setTimeout(()=>{status.textContent='';},3000); }
  function position() {
    if (!active || panel.hidden) return;
    const r = active.link.getBoundingClientRect(), p = panel.getBoundingClientRect();
    if(!r.width || !r.height){hide();return;}
    panel.style.left = Math.max(8, Math.min(r.left, innerWidth - p.width - 8)) + 'px';
    panel.style.top = (r.bottom + p.height + 12 < innerHeight ? r.bottom + 8 : Math.max(8, r.top - p.height - 8)) + 'px';
  }
  function hide() { panel.hidden = true; if(active)active.link.setAttribute('aria-expanded','false');active = null; }
  function soonHide() { clearTimeout(closeTimer); closeTimer = setTimeout(() => {
    if (!panel.matches(':hover,:focus-within') && !active?.link.matches(':hover,:focus') && !active?.action?.matches(':hover,:focus')) hide();
  }, 180); }
  function button(label, action) {
    const el = document.createElement('button');el.type = 'button';el.textContent = label;el.onclick = action;panel.append(el);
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
  function render() {
    if (!active) return;
    const info = active;panel.replaceChildren();
    const title = document.createElement('strong');title.textContent = info.name();panel.append(title);
    const p = document.createElement('p');
    if (info.kind === 'switch') {
      p.textContent = input === 'mouse'
        ? t('點擊開啟；Ctrl＋右鍵切換連結。也可按下方按鈕，或聚焦連結後按 Alt＋S。', 'Click to open; Ctrl + right-click to switch. Or use the button below / Alt + S while focused.')
        : t('點擊開啟；點旁邊的「切換」按鈕更換連結，不需要右鍵。', 'Tap to open; use the adjacent Switch button to change the link. No right-click needed.');
      panel.append(p);button(t('切換連結','Switch link'), () => { info.switch();render(); });
    } else if (info.kind === 'credentials') {
      p.textContent = input === 'mouse'
        ? t('在此面板顯示時按 Alt＋U 複製帳號、Alt＋P 複製密碼，或點下方按鈕。', 'While this panel is open, Alt + U copies the account; Alt + P copies the password. Buttons work too.')
        : t('點下方按鈕複製帳號或密碼，再開啟 Auto Club。', 'Use the buttons to copy the account or password, then open Auto Club.');
      panel.append(p);
      for (const [key,label] of [['account',t('帳號','Account')],['password',t('密碼','Password')]]) {
        const row = document.createElement('label');row.textContent = label;
        const value = document.createElement('input');value.readOnly = true;value.value = info.values[key];value.setAttribute('aria-label', label);row.append(value);panel.append(row);
        button(t('複製','Copy ') + label, () => copy(key));
      }
    } else {
      p.textContent = input === 'mouse'
        ? t('點擊開啟；按住圖示再拖曳可調整順序。', 'Click to open; hold and drag an icon to reorder.')
        : t('點一下開啟；長按圖示後拖曳可調整順序。', 'Tap to open; long-press and drag an icon to reorder.');
      panel.append(p);
    }
    button(t('關閉','Close'), hide);position();
  }
  function show(info) {
    clearTimeout(closeTimer);if(active && active !== info)active.link.setAttribute('aria-expanded','false');
    active = info;info.link.removeAttribute('title');info.link.setAttribute('aria-expanded','true');panel.hidden = false;render();
  }
  function attach(info, actionLabel) {
    const {link} = info;link.removeAttribute('title');link.dataset.shortcutReady = 'true';
    link.setAttribute('aria-controls', panel.id);link.setAttribute('aria-expanded','false');
    link.addEventListener('pointerenter', e => { if(e.pointerType !== 'touch')show(info); });
    link.addEventListener('pointerleave', soonHide);link.addEventListener('focus', () => show(info));link.addEventListener('blur', soonHide);
    link.addEventListener('keydown', e => {
      if (info.kind === 'switch' && e.altKey && e.key.toLowerCase() === 's') { e.preventDefault();info.switch();show(info); }
    });
    if (actionLabel) {
      const action = document.createElement('button');action.type = 'button';action.className = 'schedule-link-action';
      action.textContent = actionLabel;action.setAttribute('aria-label', info.kind === 'switch' ? t('切換連結','Switch link') : t('顯示 Auto Club 帳密','Show Auto Club credentials'));
      action.onclick = () => {if(info.kind === 'switch')info.switch();show(info);};
      info.action=action;action.addEventListener('focus',()=>show(info));action.addEventListener('pointerleave',soonHide);action.addEventListener('blur',soonHide);
      link.after(action);
    }
  }
  function social() {
    document.querySelectorAll('.social-sidebar a:not([data-shortcut-ready])').forEach(link => attach({link,kind:'social',name:()=>link.getAttribute('aria-label') || link.querySelector('img')?.alt || 'Social'}));
  }
  social();document.addEventListener('schedule:links-updated',social);
  const music = document.querySelector('#music-service-link');
  if (music) {
    const services = {
      spotify: {name:'Spotify',url:'https://open.spotify.com/',icon:'assets/social-icons/spotify.svg'},
      youtube: {name:'YouTube Music',url:'https://music.youtube.com/',icon:'assets/social-icons/youtubemusic.svg'}
    };
    let selected = 'spotify';try { if(localStorage.getItem('scheduleMusicServiceV1') === 'youtube') selected = 'youtube'; } catch {}
    const apply = () => {
      const service = services[selected];delete music.dataset.googleAccountOriginalHref;music.href = service.url;music.querySelector('span').textContent = service.name;
      window.ScheduleIcons.assign(music.querySelector('img'),service.icon,service.url);music.setAttribute('aria-label',service.name);
      document.dispatchEvent(new CustomEvent('schedule:links-updated',{detail:{root:music.parentElement}}));
    };
    const info = {link:music,kind:'switch',name:()=>services[selected].name,switch:()=>{
      selected = selected === 'spotify' ? 'youtube' : 'spotify';apply();try {localStorage.setItem('scheduleMusicServiceV1',selected);}catch{}
      notify(t('已切換至 ','Switched to ') + services[selected].name);
    }};
    apply();attach(info,'⇄');
    music.addEventListener('contextmenu',e=>{if(e.ctrlKey || e.metaKey){e.preventDefault();e.stopPropagation();info.switch();show(info);}});
  }
  const graph = document.querySelector('#graphing-calculator-link');
  if(graph) {
    const info = {link:graph,kind:'switch',name:()=>graph.dataset.graphingCalculator === 'desmos' ? 'Desmos' : 'GeoGebra',switch:()=>{
      graph.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,ctrlKey:true}));graph.removeAttribute('title');
    }};
    attach(info,'⇄');graph.addEventListener('contextmenu',e=>{if(e.ctrlKey || e.metaKey){graph.removeAttribute('title');show(info);}});
  }
  const club = document.querySelector('#auto-club-link');
  if(club) {
    const match = (club.title || '').match(/帳號：([^；]+)；密碼：(.+)/);
    if(match)attach({link:club,kind:'credentials',name:()=> 'Auto Club',values:{account:match[1],password:match[2]}},'ⓘ');
  }
  panel.addEventListener('pointerenter',()=>clearTimeout(closeTimer));panel.addEventListener('pointerleave',soonHide);panel.addEventListener('focusout',soonHide);
  document.addEventListener('pointerdown', e => {if(!panel.contains(e.target) && !e.target.closest('[data-shortcut-ready],.schedule-link-action'))hide();},true);
  function useInput(next) {if(input !== next){input = next;if(active)render();}}
  document.addEventListener('pointermove',e=>{if(e.pointerType === 'mouse')useInput('mouse');else if(e.pointerType === 'touch' || e.pointerType === 'pen')useInput('touch');},{passive:true});
  document.addEventListener('pointerdown',e=>useInput(e.pointerType === 'mouse' ? 'mouse' : 'touch'),{passive:true,capture:true});
  fine.addEventListener('change',e=>useInput(e.matches ? 'mouse' : 'touch'));
  document.addEventListener('keydown',e=>{
    if(e.key === 'Escape')hide();
    if(active?.kind !== 'credentials' || !e.altKey || e.ctrlKey || e.metaKey || e.repeat || e.target.matches('input,textarea,[contenteditable="true"]'))return;
    const key=e.key.toLowerCase();if(key === 'u' || key === 'p'){e.preventDefault();copy(key === 'u' ? 'account' : 'password');}
  });
  document.addEventListener('schedule:language-changed',()=>{if(active)render();});
  window.addEventListener('scroll',position,{passive:true,capture:true});window.addEventListener('resize',position);
})();
