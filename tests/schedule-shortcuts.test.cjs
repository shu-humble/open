const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
function setup(){
  class Node {
    constructor(tag='div'){this.tag=tag;this.children=[];this.dataset={};this.style={};this.attrs={};this.events={};this.hidden=false;}
    append(...items){this.children.push(...items);} replaceChildren(){this.children=[];}
    setAttribute(k,v){this.attrs[k]=v;} getAttribute(k){return this.attrs[k];} removeAttribute(k){delete this.attrs[k];if(k==='title')this.title='';}
    addEventListener(k,fn){(this.events[k]??=[]).push(fn);} fire(k,e={}){for(const fn of this.events[k]||[])fn(e);}
    after(node){this.action=node;} matches(){return false;} contains(){return false;}
    getBoundingClientRect(){return {left:20,top:20,bottom:40,width:100,height:20};}
    querySelector(s){return s==='span'?this.label:this.image;}
  }
  const document=new Node(),body=new Node(),music=new Node('a'),club=new Node('a'),media=new Node();
  media.matches=false;
  music.image=new Node('img');music.label=new Node('span');club.title='帳號：sample-account；密碼：sample-password';
  document.body=body;document.createElement=tag=>new Node(tag);document.querySelectorAll=()=>[];
  document.querySelector=s=>s==='#music-service-link'?music:s==='#auto-club-link'?club:null;
  document.dispatchEvent=()=>{};
  const store=new Map(),written=[],window=new Node();window.ScheduleIcons={assign(){}};
  const ctx={document,window,matchMedia:()=>media,innerWidth:390,innerHeight:844,localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},navigator:{clipboard:{writeText:async v=>written.push(v)}},setTimeout:()=>1,clearTimeout(){},CustomEvent:class{}};
  vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../schedule-shortcuts.js'),'utf8'),ctx);
  const panel=body.children[0],status=body.children[1];
  const text=()=>panel.children.map(c=>c.textContent||'').join(' ');
  const key=(k,extra={})=>document.fire('keydown',{key:k,altKey:true,target:{matches:()=>false},preventDefault(){},...extra});
  return {document,music,club,media,ctx,panel,status,text,key,written,store};
}
test('music switches by Ctrl-right-click or adjacent button and retains selection',()=>{
  const s=setup();let prevented=false,stopped=false;
  s.music.fire('contextmenu',{ctrlKey:true,preventDefault(){prevented=true;},stopPropagation(){stopped=true;}});
  assert.ok(prevented&&stopped);assert.equal(s.music.href,'https://music.youtube.com/');assert.equal(s.store.get('scheduleMusicServiceV1'),'youtube');
  s.music.dataset.googleAccountOriginalHref='https://music.youtube.com/';
  s.music.action.onclick();assert.equal(s.music.href,'https://open.spotify.com/');assert.equal(s.music.dataset.googleAccountOriginalHref,undefined);
  s.music.fire('contextmenu',{ctrlKey:false,metaKey:false});assert.equal(s.music.href,'https://open.spotify.com/');
});
test('hints follow actual touch and mouse input and hardware capability changes',()=>{
  const s=setup();s.music.action.onclick();assert.match(s.text(),/不需要右鍵/);
  s.document.fire('pointermove',{pointerType:'mouse'});assert.match(s.text(),/Ctrl＋右鍵/);
  s.document.fire('pointerdown',{pointerType:'touch',target:{closest:()=>true}});assert.match(s.text(),/不需要右鍵/);
  s.media.fire('change',{matches:true});assert.match(s.text(),/Ctrl＋右鍵/);
});
test('credential shortcuts copy only while the panel is open and ignore text editing',async()=>{
  const s=setup();s.key('u');assert.equal(s.written.length,0);
  s.club.action.onclick();s.key('u');s.key('p');await Promise.resolve();
  assert.deepEqual(s.written,['sample-account','sample-password']);
  s.key('u',{target:{matches:()=>true}});assert.equal(s.written.length,2);
  s.document.fire('keydown',{key:'Escape'});s.key('p');assert.equal(s.written.length,2);
});
test('clipboard failure offers manual copying without reporting success',async()=>{
  const s=setup();s.ctx.navigator.clipboard.writeText=async()=>{throw Error('denied');};s.club.action.onclick();s.key('p');await new Promise(setImmediate);
  assert.match(s.status.textContent,/手動複製/);assert.doesNotMatch(s.status.textContent,/已複製/);
});
