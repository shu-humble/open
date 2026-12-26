const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const html=read('MusicTheory.html');
const scripts=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
scripts.forEach(code=>new vm.Script(code));
const core=vm.runInNewContext(scripts[0]+';MusicTheoryCore;');
const plain=value=>JSON.parse(JSON.stringify(value));
let seed=0x1312;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;}

test('generated HTML is standalone and matches maintained source',()=>{
  assert.doesNotMatch(html,/<script[^>]+src=|<link[^>]+stylesheet|@import|url\(https?:/i);
  assert.equal(scripts[0],read('music/core.js'));
  assert.equal(scripts[1],read('music/app.js'));
  assert.equal(core.KEYS.length,15);
  assert.deepEqual(plain(core.KEYS.find(k=>k.count===3)),{count:3,major:'A',minor:'F♯'});
  assert.deepEqual(plain(core.KEYS.find(k=>k.count===-7)),{count:-7,major:'C♭',minor:'A♭'});
});
test('all 21 spelled note choices remain available for every reading question',()=>{
  for(const kind of ['notes','major','minor'])for(let i=0;i<200;i++){
    const q=core.createQuestion(kind,core.DEFAULTS,random);
    assert.equal(q.options.length,21);
    assert.equal(new Set(q.options.map(o=>o.id)).size,21);
    assert.ok(q.options.some(o=>o.id==='C♭'));
    assert.ok(q.options.some(o=>o.id==='B♯'));
    assert.ok(q.correct.every(answer=>q.options.some(o=>o.id===answer)));
  }
});
test('all supplied scales, triads, and spellings are musically correct',()=>{
  assert.deepEqual(plain(core.SCALES.map(x=>x.intervals)),[[0,2,4,5,7,9,11,12],[0,2,4,7,9,12],[0,2,3,5,7,8,10,12],[0,2,3,5,7,8,11,12],[0,2,3,5,7,9,11,12]]);
  assert.deepEqual(plain(core.CHORDS.map(x=>x.intervals)),[[0,4,7],[0,3,7],[0,4,8],[0,3,6]]);
  assert.deepEqual(plain(core.spelledNotes(core.CHORDS[2])),['C','E','G♯']);
  assert.deepEqual(plain(core.spelledNotes(core.CHORDS[3])),['C','E♭','G♭']);
  assert.deepEqual(plain(core.spelledNotes(core.SCALES[2],60,true)),['C','B♭','A♭','G','F','E♭','D','C']);
  for(const item of [...core.SCALES,...core.CHORDS])for(let root=48;root<60;root++){
    core.spelledNotes(item,root).forEach((name,i)=>{
      assert.ok(name.length<=3,'No impossible repeated accidentals: '+name);
      assert.equal((core.pitch(name)+12)%12,(root+item.intervals[i])%12);
    });
  }
});
test('5000 reading/listening questions: answers, ranges, and equivalence are valid',()=>{
  let last='';const clefs=new Set(),signs=new Set();
  for(let i=0;i<5000;i++){
    const settings={...core.DEFAULTS,accidentals:[3,5,7][i%3],direction:'mixed',clef:'mixed',noteAccidentals:true,noteRange:'extended'};
    const q=core.createQuestion(['notes','major','minor','scales','chords'][i%5],settings,random,last);
    assert.equal(q.options.length,new Set(q.options.map(o=>o.id)).size);
    assert.ok(core.isCorrect(q,q.correct));assert.equal(core.isCorrect(q,[]),false);
    if(q.key){assert.ok(Math.abs(q.key.count)<=settings.accidentals);signs.add(Math.sign(q.key.count));}
    if(q.note){clefs.add(q.clef);assert.equal((core.pitch(q.correct[0])+12)%12,q.note.midi%12);assert.ok(q.note.diatonic>0);}
    if(q.item?.id==='melodic')assert.equal(q.down,false);
    if(q.down&&q.item.id==='natural')assert.ok(q.options.find(o=>o.id==='natural').label.includes('旋律小調下行'));
    assert.notEqual(q.identity,last);last=q.identity;
  }
  assert.equal(clefs.size,2);assert.equal(signs.size,3);
});
test('33-question mock exam precisely follows 10 + 8 + 6 + 9 weighting',()=>{
  for(let i=0;i<30;i++){
    const p=core.examPlan(random);assert.equal(p.length,33);
    for(const[kind,count]of Object.entries({notes:10,major:8,minor:6,listening:9}))assert.equal(p.filter(k=>k===kind).length,count);
  }
  for(const item of [...core.SCALES,...core.CHORDS]){
    const kind=core.SCALES.includes(item)?'scales':'chords';
    assert.equal(core.createQuestion(kind,{...core.DEFAULTS,forcedItem:item.id},random).item.id,item.id);
  }
});
test('solfege notation agrees with key signature, pitch, and both minor systems',()=>{
  const letters='CDEFGAB';
  for(const minorSystem of ['do','la'])for(let i=0;i<1000;i++){
    const q=core.createQuestion('solfege',{...core.DEFAULTS,solfegeMode:'mixed',minorSystem},random);
    const signed=q.key.count>=0?'FCGDAEB':'BEADGCF',altered=new Set(signed.slice(0,Math.abs(q.key.count)));
    q.notation.forEach((note,index)=>{const letter=letters[note.diatonic%7];assert.equal(core.midiFromDiatonic(note.diatonic)+(altered.has(letter)?Math.sign(q.key.count):0),q.notes[index]);});
    assert.equal(q.correct.length,4);assert.ok(core.isCorrect(q,q.correct));
    assert.ok(core.isCorrect(q,q.correct.map(s=>s==='So'?'sol':s==='Ti'?'si':s.toLowerCase())));
    assert.ok(!core.isCorrect(q,['wrong','wrong','wrong','wrong']));
  }
});
test('audio events play individual notes before the same pitches together',()=>{
  for(const tempo of [60,100,160])for(const notes of [[60,64,67],[60,62,63,65,67,68,71,72]]){
    const p=core.planPlayback(notes,tempo),individual=p.events.slice(0,notes.length),together=p.events.slice(notes.length);
    assert.equal(p.events.length,notes.length*2);assert.ok(individual.every((e,i)=>i===0||e.at>individual[i-1].at));
    assert.ok(together.every(e=>e.at===together[0].at&&e.voices===notes.length));
    assert.ok(together[0].at>individual.at(-1).at+individual.at(-1).duration);assert.ok(p.duration>together[0].at+together[0].duration);
  }
  assert.equal(core.planPlayback([60,64,67],100,'sequence').events.length,3);
  assert.ok(core.planPlayback([60,64,67],100,'together').events.every(e=>e.at===0));
});
test('staff positions, score, and corrupt settings handling',()=>{
  assert.deepEqual(plain(core.signaturePositions(7)),[0,3,-1,2,5,1,4]);assert.deepEqual(plain(core.signaturePositions(-7)),[4,1,5,2,6,3,7]);
  assert.deepEqual(plain(core.signaturePositions(3,'bass')),[2,5,1]);assert.deepEqual(plain(core.score([{correct:true},{correct:false}])),{correct:1,total:2,accuracy:50});
  assert.deepEqual(plain(core.cleanSettings(null)),plain(core.DEFAULTS));assert.match(scripts[1],/form\.elements\.namedItem\(k\)/);assert.doesNotMatch(scripts[1],/form\.elements\[k\]/);
});
test('Schedule logo is after Chorale, with legacy custom-link IDs preserved',()=>{
  const schedule=read('Schedule.html');assert.match(schedule,/Chorale <\/a>\s*<a id="music-theory-link" href="MusicTheory.html"/);
  assert.match(schedule,/link\.id === 'music-theory-link' \? 'built-in-music-theory' : `built-in-\$\{builtInIndex\+\+\}`/);assert.equal((schedule.match(/id="music-theory-link"/g)||[]).length,1);
});


test('practice has no personal-site navigation or answer reveal control',()=>{
  assert.doesNotMatch(html,/href=["'][^"']*(?:Schedule|Games|index)\.html/i);
  assert.doesNotMatch(html,/id="reveal"/);
  assert.ok(!scripts[1].includes("$('reveal')"), 'removed reveal control must have no startup handler');
  assert.match(html,/id="skip-button"/);
});

test('every attempt is counted, wrong options remain red, and correct feedback lasts 1.2 seconds',()=>{
  const source=read('music/app.js');
  const grading=source.slice(source.indexOf('  function completeQuestion('),source.indexOf('  function showResults('));
  function setup(kind='notes'){
    const elements=new Map(),pending=[],buttons=['C','D','E'].map(answer=>{const classes=new Set();return {dataset:{answer},disabled:false,classes,classList:{toggle(name,enabled){if(enabled)classes.add(name);else classes.delete(name);}}};});
    const inputs=Array.from({length:4},()=>({value:'wrong',disabled:false,focus(){}}));
    const get=id=>{if(!elements.has(id))elements.set(id,{replaceChildren(){}});return elements.get(id);};
    const context={C:core,$:get,document:{querySelectorAll:selector=>selector.includes('input')?inputs:buttons},stopAudio(){},save(){},score(){},next(){context.advanced++;},advanced:0,setTimeout:(fn,delay)=>{context.delay=delay;pending.push(fn);return pending.length;}};
    vm.createContext(context);
    vm.runInContext('let graded=false,attempts=[],records=[],stats={total:0,correct:0},advanceTimer=null;let question='+JSON.stringify({kind,correct:kind==='notes'?['C']:['Do','Re','Mi','Fa']})+';'+grading,context);
    return {context,elements,buttons,inputs,pending,run:code=>vm.runInContext(code,context)};
  }
  const retry=setup();retry.run("grade(['D'])");assert.equal(retry.run('records.length'),0);assert.equal(retry.pending.length,0);assert.ok(retry.buttons.every(button=>!button.disabled));assert.doesNotMatch(retry.elements.get('feedback').textContent,/正確答案|C/);
  retry.run("grade(['E'])");assert.equal(retry.run('stats.total'),2);assert.ok(retry.buttons[1].classes.has('is-wrong'));assert.ok(retry.buttons[2].classes.has('is-wrong'));
  retry.run("grade(['C'])");assert.equal(retry.run('records.length'),1);assert.equal(retry.run('records[0].correct'),true);assert.equal(retry.run('records[0].attempts'),3);assert.equal(retry.run('stats.correct'),1);assert.equal(retry.run('stats.total'),3);assert.deepEqual(plain(retry.run('C.score(records)')),{correct:1,total:3,accuracy:33});assert.equal(retry.context.delay,1200);assert.equal(retry.pending.length,1);retry.run("grade(['C']);skipQuestion()");assert.equal(retry.run('records.length'),1);retry.pending[0]();assert.equal(retry.context.advanced,1);
  const first=setup();first.run("grade(['C'])");assert.equal(first.run('stats.correct'),1);
  const skip=setup();skip.run('skipQuestion()');assert.equal(skip.run('records[0].skipped'),true);assert.equal(skip.run('stats.correct'),0);assert.equal(skip.context.advanced,1);assert.equal(skip.run('stats.total'),1);
  const solfege=setup('solfege');solfege.run("grade(['wrong','wrong','wrong','wrong'])");assert.ok(solfege.inputs.every(input=>!input.disabled));assert.equal(solfege.run('records.length'),0);solfege.inputs.forEach((input,i)=>input.value=['Do','Re','Mi','Fa'][i]);solfege.run("grade(['Do','Re','Mi','Fa'])");assert.equal(solfege.pending.length,1);
});


test('wrong-answer hints choose major/minor and sharp/flat methods without naming the tonic',()=>{
  const source=read('music/app.js');
  const code=source.slice(source.indexOf('  function keySignatureHint('),source.indexOf('  function grade('));
  const hint=vm.runInNewContext(code+';keySignatureHint;');
  assert.match(hint({kind:'major',key:{count:3}}),/往上一個音名找 Do/);
  assert.match(hint({kind:'minor',key:{count:3}}),/往下一個音名找 La/);
  assert.match(hint({kind:'major',key:{count:-3}}),/倒數第二個/);
  assert.match(hint({kind:'minor',key:{count:-3}}),/往下數兩個音名/);
  assert.doesNotMatch(hint({kind:'major',key:{count:-1}}),/F 大調/);
  assert.doesNotMatch(hint({kind:'minor',key:{count:-1}}),/d 小調/);
  for(const kind of ['major','minor'])for(const count of [-7,-1,0,1,7])assert.ok(hint({kind,key:{count}}).startsWith('提示'));
  assert.equal(hint({kind:'notes'}),'');
});


test('selected practice banks exclude mastered items and generate matching questions',()=>{
  assert.equal(new Set(core.BANK.map(entry=>entry.id)).size,core.BANK.length);
  assert.equal(core.cleanBank(null).length,core.BANK.length);
  assert.deepEqual(plain(core.cleanBank(['bad','chords:minor-triad','chords:minor-triad'])),['chords:minor-triad']);
  const selected=core.BANK.map(entry=>entry.id).filter(id=>id!=='chords:major-triad');
  const chords=core.practicePool(selected,'chords',core.DEFAULTS);
  assert.equal(chords.length,3);
  assert.ok(chords.every(entry=>entry.item!=='major-triad'));
  for(const entry of core.BANK){
    for(let i=0;i<20;i++){
      const q=core.createBankQuestion(entry,{...core.DEFAULTS,solfegeMode:'mixed'},random);
      assert.equal(q.kind,entry.kind);
      if(entry.count!==undefined)assert.equal(q.key.count,entry.count);
      if(entry.clef)assert.equal(q.clef,entry.clef);
      if(entry.item)assert.equal(q.item.id,entry.item);
      if(entry.mode)assert.equal(q.mode,entry.mode);
      assert.ok(core.isCorrect(q,q.correct));
    }
  }
  assert.equal(core.practicePool(['chords:minor-triad'],'custom',core.DEFAULTS).length,1);
  assert.equal(core.practicePool([],'custom',core.DEFAULTS).length,0);
  assert.equal(core.practicePool(['minor:7'],'minor',{...core.DEFAULTS,accidentals:3}).length,0);
  assert.equal(core.practicePool(['solfege:minor'],'custom',core.DEFAULTS).length,1);
});

test('listening hints compare every candidate instead of revealing the requested answer',()=>{
  const source=read('music/app.js');
  const fn=vm.runInNewContext(source.slice(source.indexOf('  function listeningHint('),source.indexOf('  function grade('))+';listeningHint;',{C:core});
  const chordHint=fn({kind:'chords',item:core.CHORDS[0]});
  for(const chord of core.CHORDS)assert.ok(chordHint.includes(chord.name)&&chordHint.includes(chord.degrees.join(' – ')));
  assert.equal(chordHint,fn({kind:'chords',item:core.CHORDS[3]}));
  for(const scale of core.SCALES)assert.ok(fn({kind:'scales'}).includes(scale.name));
  assert.equal(fn({kind:'notes'}),'');
});


test('ending a session includes attempts on the current unfinished question',()=>{
  const source=read('music/app.js');
  const start=source.indexOf("  $('finish-button').onclick=");
  const handler=source.slice(start,source.indexOf("  document.querySelectorAll('[data-close]')",start));
  const button={},context={$:()=>button,records:[],attempts:[['wrong'],['wrong']],graded:false,totalQuestions:()=>5,confirm:()=>true,toast(){},completeQuestion:()=>context.completed++,showResults:()=>context.shown++,completed:0,shown:0};
  vm.runInNewContext(handler,context);button.onclick();assert.equal(context.completed,1);assert.equal(context.shown,1);
  context.confirm=()=>false;button.onclick();assert.equal(context.completed,1);
});

test('visual hints align note names, syllables and degrees with altered-note frames',()=>{
  const make=tag=>({tag,children:[],append(...items){this.children.push(...items);},replaceChildren(){this.children=[];},setAttribute(){}});
  const container=make('div'),source=read('music/app.js');
  const render=vm.runInNewContext(source.slice(source.indexOf('  function renderHint('),source.indexOf('  function grade('))+';renderHint;',{C:core,$:()=>container,document:{createElement:make}});
  render({kind:'chords'},'hint');
  const charts=container.children.slice(1);
  assert.equal(charts.length,4);
  const minorRows=charts[1].children[1].children[0].children;
  assert.deepEqual(minorRows.map(row=>row.children[2].textContent),['E♭','Me','♭3']);
  assert.ok(minorRows.every(row=>row.children[2].className==='flat'));
  const augmentedRows=charts[2].children[1].children[0].children;
  assert.deepEqual(augmentedRows.map(row=>row.children[3].textContent),['G♯','Si','♯5']);
  assert.ok(augmentedRows.every(row=>row.children[3].className==='sharp'));
  render({kind:'scales'},'hint');
  assert.equal(container.children.length,7);
  const descending=container.children[6].children[1].children[0].children;
  assert.deepEqual(descending[0].children.slice(1).map(cell=>cell.textContent),['C','B♭','A♭','G','F','E♭','D','C']);
  assert.deepEqual(descending[2].children.slice(1).map(cell=>cell.textContent),['1','♭7','♭6','5','4','♭3','2','1']);
  render({kind:'scales'},'');assert.equal(container.children.length,0);
});


test('staff reading hints guide clef landmarks and solfege steps without revealing answers',()=>{
  const source=read('music/app.js');
  const fn=vm.runInNewContext(source.slice(source.indexOf('  function staffReadingHint('),source.indexOf('  function keySignatureHint('))+';staffReadingHint;');
  assert.match(fn({kind:'notes',clef:'treble',correct:['F♯']}),/E – G – B – D – F/);
  assert.doesNotMatch(fn({kind:'notes',clef:'treble',correct:['F♯']}),/F♯/);
  assert.match(fn({kind:'notes',clef:'bass',correct:['B♭']}),/G – B – D – F – A/);
  assert.doesNotMatch(fn({kind:'notes',clef:'bass',correct:['B♭']}),/B♭/);
  assert.match(fn({kind:'solfege',key:{count:2},correct:['Do','Re','Mi','So']}),/唱名推算三步驟/);
  assert.equal(fn({kind:'notes'}),'');
});
