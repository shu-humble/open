const MusicTheoryCore = (() => {
  'use strict';
  const LETTERS = ['C','D','E','F','G','A','B'];
  const NATURAL = [0,2,4,5,7,9,11];
  const KEYS = [[-7,'C♭','A♭'],[-6,'G♭','E♭'],[-5,'D♭','B♭'],[-4,'A♭','F'],[-3,'E♭','C'],[-2,'B♭','G'],[-1,'F','D'],[0,'C','A'],[1,'G','E'],[2,'D','B'],[3,'A','F♯'],[4,'E','C♯'],[5,'B','G♯'],[6,'F♯','D♯'],[7,'C♯','A♯']].map(([count,major,minor])=>({count,major,minor}));
  const SCALES = [
    {id:'major',name:'大調音階',en:'Major',intervals:[0,2,4,5,7,9,11,12],degrees:['1','2','3','4','5','6','7','1'],solfege:['Do','Re','Mi','Fa','So','La','Ti','Do'],tip:'全、全、半、全、全、全、半。第三級是大三度，第七級距主音半音。'},
    {id:'pentatonic',name:'大調五聲音階',en:'Pentatonic',intervals:[0,2,4,7,9,12],degrees:['1','2','3','5','6','1'],solfege:['Do','Re','Mi','So','La','Do'],tip:'1、2、3、5、6 級，沒有第四、第七級，也沒有相鄰半音。'},
    {id:'natural',name:'自然小調',en:'Natural minor',intervals:[0,2,3,5,7,8,10,12],degrees:['1','2','♭3','4','5','♭6','♭7','1'],solfege:['Do','Re','Me','Fa','So','Le','Te','Do'],tip:'同主音大調的第三、六、七級降低半音。下行與古典旋律小調下行相同。'},
    {id:'harmonic',name:'和聲小調',en:'Harmonic minor',intervals:[0,2,3,5,7,8,11,12],degrees:['1','2','♭3','4','5','♭6','7','1'],solfege:['Do','Re','Me','Fa','So','Le','Ti','Do'],tip:'自然小調升高第七級，降六級到第七級形成增二度（3 個半音）。'},
    {id:'melodic',name:'旋律小調（上行）',en:'Melodic minor ↑',intervals:[0,2,3,5,7,9,11,12],degrees:['1','2','♭3','4','5','6','7','1'],solfege:['Do','Re','Me','Fa','So','La','Ti','Do'],tip:'古典旋律小調上行時升高自然小調的第六、七級，下行回到自然小調。'}
  ];
  const CHORDS = [
    {id:'major-triad',name:'大三和弦',en:'Major triad',intervals:[0,4,7],degrees:['1','3','5'],solfege:['Do','Mi','So'],tip:'大三度＋小三度：根音到三音 4 個半音，根音到五音 7 個半音。'},
    {id:'minor-triad',name:'小三和弦',en:'Minor triad',intervals:[0,3,7],degrees:['1','♭3','5'],solfege:['Do','Me','So'],tip:'小三度＋大三度：根音到三音 3 個半音，根音到五音 7 個半音。'},
    {id:'augmented',name:'增三和弦',en:'Augmented triad',intervals:[0,4,8],degrees:['1','3','♯5'],solfege:['Do','Mi','Si'],tip:'兩個大三度：4＋4 個半音。五音是增五度。'},
    {id:'diminished',name:'減三和弦',en:'Diminished triad',intervals:[0,3,6],degrees:['1','♭3','♭5'],solfege:['Do','Me','Se'],tip:'兩個小三度：3＋3 個半音。五音是減五度。'}
  ];
  const BANK = [
    ...['treble','bass'].map(clef=>({id:'notes:'+clef,kind:'notes',clef,name:clef==='treble'?'高音譜號音名':'低音譜號音名'})),
    ...['major','minor'].flatMap(kind=>KEYS.map(key=>({id:kind+':'+key.count,kind,count:key.count,name:key[kind]+' '+(kind==='major'?'大調':'小調')+'（'+(key.count===0?'無升降':Math.abs(key.count)+(key.count>0?'♯':'♭'))+'）'}))),
    ...SCALES.map(item=>({id:'scales:'+item.id,kind:'scales',item:item.id,name:item.name})),
    ...CHORDS.map(item=>({id:'chords:'+item.id,kind:'chords',item:item.id,name:item.name})),
    ...['major','minor'].map(mode=>({id:'solfege:'+mode,kind:'solfege',mode,name:(mode==='major'?'大調':'小調')+'唱名'}))
  ];
  function cleanBank(selection){
    if(!Array.isArray(selection))return BANK.map(entry=>entry.id);
    return BANK.filter(entry=>selection.includes(entry.id)).map(entry=>entry.id);
  }
  function practicePool(selection,topic,settings){
    const selected=new Set(cleanBank(selection));
    return BANK.filter(entry=>selected.has(entry.id)
      && (topic==='custom'||entry.kind===topic)
      && (entry.count===undefined||Math.abs(entry.count)<=settings.accidentals)
      && (!entry.clef||settings.clef==='mixed'||entry.clef===settings.clef)
      && (!entry.mode||topic==='custom'||settings.solfegeMode==='mixed'||entry.mode===settings.solfegeMode));
  }
  function createBankQuestion(entry,settings=DEFAULTS,rng=Math.random,previous=''){
    const options={...settings};
    if(entry.clef)options.clef=entry.clef;
    if(entry.count!==undefined)options.forcedKeyCount=entry.count;
    if(entry.item)options.forcedItem=entry.item;
    if(entry.mode)options.solfegeMode=entry.mode;
    return createQuestion(entry.kind,options,rng,previous);
  }
  const DEFAULTS = {length:0,accidentals:7,clef:'mixed',root:'random',direction:'up',tempo:100,volume:55,noteRange:'basic',noteAccidentals:false,solfegeMode:'major',minorSystem:'do',playback:'both',timer:false};
  function cleanSettings(raw={}) {
    raw=raw&&typeof raw==='object'?raw:{};
    const pick=(k,values)=>values.includes(raw[k])?raw[k]:DEFAULTS[k];
    const num=(k,min,max)=>Number.isFinite(Number(raw[k]))?Math.min(max,Math.max(min,Number(raw[k]))):DEFAULTS[k];
    return {length:pick('length',[0,10,20]),accidentals:pick('accidentals',[3,5,7]),clef:pick('clef',['treble','bass','mixed']),root:pick('root',['random','c']),direction:pick('direction',['up','mixed']),tempo:num('tempo',60,160),volume:num('volume',0,100),noteRange:pick('noteRange',['basic','extended']),noteAccidentals:raw.noteAccidentals===true,solfegeMode:pick('solfegeMode',['major','minor','mixed']),minorSystem:pick('minorSystem',['do','la']),playback:pick('playback',['both','sequence','together']),timer:raw.timer===true};
  }
  function shuffle(values,rng=Math.random){const out=[...values];for(let i=out.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}
  const choose=(array,rng)=>array[Math.floor(rng()*array.length)];
  const chooseClef=(settings,rng)=>settings.clef==='mixed'?choose(['treble','bass'],rng):settings.clef;
  function pitch(name){const base=NATURAL[LETTERS.indexOf(name[0].toUpperCase())];return base+[...name.slice(1)].reduce((n,c)=>n+(c==='♯'?1:c==='♭'?-1:0),0);}
  function midiFromDiatonic(index){return 12+Math.floor(index/7)*12+NATURAL[((index%7)+7)%7];}
  function noteOptions(){return ['♯','','♭'].flatMap(accidental=>LETTERS.map(letter=>({id:letter+accidental,label:letter+accidental})));}
  function makeKey(mode,settings,rng){
    const key=choose(KEYS.filter(k=>Math.abs(k.count)<=settings.accidentals&&(settings.forcedKeyCount===undefined||k.count===settings.forcedKeyCount)),rng),clef=chooseClef(settings,rng);
    const count=key.count===0?'無升降記號':`${Math.abs(key.count)} 個${key.count>0?'升':'降'}記號`;
    return {kind:mode,key,clef,correct:[key[mode]],options:noteOptions(),identity:`${mode}:${key.count}:${clef}`,prompt:mode==='major'?'___ major':'___ minor',explanation:`${count}：${key.major} 大調／${key.minor} 小調。${key.count>0?'升記號依序為 F C G D A E B；大調主音在最後一個升記號上方半音。':key.count<0?'降記號依序為 B E A D G C F；兩個以上時，倒數第二個降記號是大調主音。只有一個降記號是 F 大調。':'C 大調與 A 小調共用此調號。'}`};
  }
  function makeNote(settings,rng){
    const clef=chooseClef(settings,rng),range=clef==='treble'?(settings.noteRange==='extended'?[26,44]:[28,40]):(settings.noteRange==='extended'?[12,32]:[16,28]);
    const diatonic=range[0]+Math.floor(rng()*(range[1]-range[0]+1)),letter=LETTERS[diatonic%7];
    const accidental=settings.noteAccidentals?choose(['','♯','♭'],rng):'';
    const note={diatonic,midi:midiFromDiatonic(diatonic)+(accidental==='♯'?1:accidental==='♭'?-1:0),accidental};
    return {kind:'notes',clef,note,correct:[letter+accidental],options:noteOptions(),identity:`note:${clef}:${diatonic}:${accidental}`,prompt:'這個音的音名是？',explanation:`${clef==='treble'?'高音':'低音'}譜號，音名 ${letter+accidental}，第 ${Math.floor(diatonic/7)} 八度。高音譜五條線由下而上是 E G B D F；低音譜則是 G B D F A。加線依照同樣的字母順序延伸。`};
  }
  function makeListening(kind,settings,rng){
    const bank=kind==='scales'?SCALES:CHORDS,item=bank.find(entry=>entry.id===settings.forcedItem)||choose(bank,rng);
    // Classical descending melodic minor cannot be distinguished from natural minor by sound alone.
    const down=kind==='scales'&&item.id!=='melodic'&&settings.direction==='mixed'&&rng()<.5;
    const root=settings.root==='c'?60:48+Math.floor(rng()*12),notes=item.intervals.map(n=>n+root);if(down)notes.reverse();
    const options=bank.map(entry=>({id:entry.id,label:entry.id==='natural'&&down?'自然小調／旋律小調下行':entry.name,en:entry.en}));
    return {kind,item,root,down,notes,correct:[item.id],options,identity:`${item.id}:${root}:${down}`,prompt:kind==='scales'?'辨認音階':'辨認三和弦',explanation:item.tip+(down&&item.id==='natural'?' 本題下行同時接受自然小調與旋律小調下行。':'')};
  }
  function makeSolfege(settings,rng){
    const key=choose(KEYS.filter(k=>Math.abs(k.count)<=Math.min(settings.accidentals,5)),rng);
    const mode=settings.solfegeMode==='mixed'?choose(['major','minor'],rng):settings.solfegeMode;
    const item=SCALES.find(s=>s.id===(mode==='major'?'major':'natural')),clef=chooseClef(settings,rng),tonic=key[mode];
    const octave=clef==='treble'?4:2,baseDiatonic=octave*7+LETTERS.indexOf(tonic[0]),root=12+octave*12+pitch(tonic);
    let degree=Math.floor(rng()*7);const degrees=[degree];for(let i=1;i<4;i++){degree=Math.max(0,Math.min(7,degree+choose([-2,-1,1,2],rng)));degrees.push(degree);}
    const solfege=mode==='minor'&&settings.minorSystem==='la'?['La','Ti','Do','Re','Mi','Fa','So','La']:item.solfege;
    const correct=degrees.map(d=>solfege[d]),notes=degrees.map(d=>root+item.intervals[d]);
    const notation=degrees.map(d=>({diatonic:baseDiatonic+d,midi:root+item.intervals[d],accidental:''}));
    return {kind:'solfege',key,mode,clef,root,item,notes,notation,correct,identity:`solfege:${key.count}:${mode}:${clef}:${degrees.join(',')}`,prompt:`${mode==='major'?'大調':settings.minorSystem==='do'?'小調 · Do-based':'小調 · La-based'}：自行判斷第一個唱名`,explanation:`調號是 ${key[mode]} ${mode==='major'?'大調':'小調'}。本小節唱名：${correct.join(' – ')}。${mode==='minor'?(settings.minorSystem==='do'?'小調主音使用 Do。':'小調主音使用 La。'):'使用首調唱名，調的主音是 Do。'}`};
  }
  function createQuestion(topic,settings=DEFAULTS,rng=Math.random,previous=''){
    const kind=topic==='listening'?choose(['scales','chords'],rng):topic;
    let result;for(let i=0;i<20;i++){result=kind==='notes'?makeNote(settings,rng):kind==='major'||kind==='minor'?makeKey(kind,settings,rng):kind==='solfege'?makeSolfege(settings,rng):makeListening(kind,settings,rng);if(result.identity!==previous)break;}return result;
  }
  function normalizeSyllable(value){return String(value||'').trim().toLowerCase().replace(/^sol$/,'so');}
  function isCorrect(question,answers){if(answers.length!==question.correct.length)return false;return question.correct.every((expected,i)=>question.kind==='solfege'?(normalizeSyllable(answers[i])===normalizeSyllable(expected)||(expected==='Ti'&&normalizeSyllable(answers[i])==='si')):answers.includes(expected));}
  function examPlan(rng=Math.random){return shuffle([...Array(10).fill('notes'),...Array(8).fill('major'),...Array(6).fill('minor'),...Array(9).fill('listening')],rng);}
  function planPlayback(notes,tempo=100,mode='both'){
    const step=.39*100/tempo,events=[],phases=[];let end=0;
    if(mode!=='together'){phases.push({at:0,name:'sequence'});notes.forEach((midi,i)=>events.push({midi,at:i*step,duration:Math.max(.24,step*.84),voices:1}));end=(notes.length-1)*step+Math.max(.24,step*.84);}
    if(mode!=='sequence'){const at=mode==='together'?0:end+.5,unique=[...new Set(notes)];phases.push({at,name:'together'});unique.forEach(midi=>events.push({midi,at,duration:1.5,voices:unique.length}));end=at+1.5;}
    return {events,phases,duration:end+.3};
  }
  function signaturePositions(count,clef='treble'){const positions=count>0?[0,3,-1,2,5,1,4]:[4,1,5,2,6,3,7];return positions.slice(0,Math.abs(count)).map(p=>p+(clef==='bass'?2:0));}
  function spelledNotes(item,root=60,down=false){
    const tonic=noteName(root).replace(/-?\d+$/,''),base=LETTERS.indexOf(tonic[0]);
    const names=item.intervals.map((interval,i)=>{const degree=Number(item.degrees[i].replace(/[^0-9]/g,''))-1,index=base+degree,octave=degree===0&&interval>=12?1:0;
      const naturalMidi=12*(Math.floor(root/12)+Math.floor(index/7)+octave)+NATURAL[index%7],diff=root+interval-naturalMidi;
      return LETTERS[index%7]+(diff>0?'♯'.repeat(diff):'♭'.repeat(-diff));});return down?names.reverse():names;
  }
  function noteName(midi){return ['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'][((midi%12)+12)%12]+(Math.floor(midi/12)-1);}
  function score(records){
    const attempts=records.flatMap(record=>Array.isArray(record.attemptResults)?record.attemptResults:[record.correct]);
    const correct=attempts.filter(Boolean).length,total=attempts.length;
    return {correct,total,accuracy:total?Math.round(correct/total*100):0};
  }
  return {LETTERS,KEYS,SCALES,CHORDS,BANK,cleanBank,practicePool,createBankQuestion,DEFAULTS,cleanSettings,shuffle,pitch,midiFromDiatonic,noteOptions,createQuestion,isCorrect,examPlan,normalizeSyllable,planPlayback,signaturePositions,spelledNotes,noteName,score};
})();
