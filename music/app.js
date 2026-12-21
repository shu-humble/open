(() => {
  'use strict';
  const C=MusicTheoryCore,$=id=>document.getElementById(id),STORAGE='tonality-studio-v2';
  const LABELS={custom:'自選練習',notes:'音名',major:'大調調號',minor:'小調調號',scales:'音階聽辨',chords:'三和弦聽辨',solfege:'唱名書寫',exam:'模擬測驗'};
  const ENGLISH={notes:'Note Names',major:'Major Key Signatures',minor:'Minor Key Signatures',scales:'Scale Identification',chords:'Triad Identification',solfege:'Solfege Writing'};
  let stored={};try{stored=JSON.parse(localStorage.getItem(STORAGE)||'{}')||{};}catch{}
  let settings=C.cleanSettings(stored.settings),topic='custom',question,records=[],graded=false,plan=[],audioPlan=[],retry=null,started=Date.now(),clock=null,toastTimer;
  let bankSelection=C.cleanBank(stored.bankSelection);
  let customLength=[0,5,10,20].includes(stored.customLength)?stored.customLength:5;
  let advanceTimer=null,attempts=[];
  let stats={total:Math.max(0,Number(stored.stats?.total)||0),correct:Math.max(0,Number(stored.stats?.correct)||0)};
  let reflection=typeof stored.reflection==='string'?stored.reflection.slice(0,4000):'';
  let context,master,wave,activeNodes=[],timers=[],playing=false,playToken=0,atlasButton=null;
  const icon=name=>`<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;

  function save(){try{localStorage.setItem(STORAGE,JSON.stringify({settings,stats,reflection,bankSelection,customLength}));return true;}catch{$('storage-note').hidden=false;return false;}}
  function toast(message){clearTimeout(toastTimer);$('toast').textContent=message;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,3500);}
  function totalQuestions(){return retry?retry.length:topic==='custom'?customLength:topic==='exam'?33:topic==='solfege'?16:settings.length;}
  function score(){const pending=attempts.length&&!graded?[{attemptResults:attempts.map(answer=>C.isCorrect(question,answer))}]:[];const result=C.score([...records,...pending]);$('score-count').textContent=`${result.correct} / ${result.total}`;$('score-percent').textContent=result.accuracy+'%';}
  function updateClock(){const seconds=Math.floor((Date.now()-started)/1000);$('timer').textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');}
  function setClock(){clearInterval(clock);clock=null;$('timer').hidden=!settings.timer;if(settings.timer){updateClock();if($('results').hidden)clock=setInterval(updateClock,1000);}}
  function reset(){$('home-view').hidden=true;$('practice-layout').hidden=false;$('practice-layout').classList.remove('is-results');stopAudio();records=[];retry=null;plan=topic==='exam'?C.examPlan():[];audioPlan=C.shuffle([...C.SCALES.map(item=>({kind:'scales',id:item.id})),...C.CHORDS.map(item=>({kind:'chords',id:item.id}))]);started=Date.now();$('practice').hidden=false;$('results').hidden=true;setClock();next();}
  function setTopic(nextTopic){topic=nextTopic;reset();}
  function next(){
    clearTimeout(advanceTimer);advanceTimer=null;attempts=[];
    stopAudio();const length=totalQuestions();if(length&&records.length>=length){showResults();return;}
    let currentKind=topic==='exam'?plan[records.length]:topic;
    const options=topic==='exam'?{...settings,accidentals:7,clef:currentKind==='notes'?(plan.slice(0,records.length+1).filter(k=>k==='notes').length%2?'treble':'bass'):'mixed'}:settings;
    if(topic==='exam'&&currentKind==='listening'){const item=audioPlan[plan.slice(0,records.length+1).filter(k=>k==='listening').length-1];currentKind=item.kind;options.forcedItem=item.id;}
    if(retry)question=retry[records.length];
    else if(topic==='exam')question=C.createQuestion(currentKind,options,Math.random,question?.identity);
    else{
      const pool=C.practicePool(bankSelection,topic,settings);
      if(!pool.length){
        question=null;
        $('practice').hidden=true;$('results').hidden=false;$('practice-layout').classList.add('is-results');
        $('results').innerHTML='<h2>這個項目沒有可練習的題目</h2><p class="quiet">請勾選題庫項目，或放寬練習設定的譜號、調號範圍與唱名調式。</p><button type="button" id="edit-bank" class="primary">調整題庫</button>';
        $('edit-bank').onclick=openBank;
        score();return;
      }
      const entry=pool[Math.floor(Math.random()*pool.length)];
      question=C.createBankQuestion(entry,settings,Math.random,question?.identity);
    }
    graded=false;
    render();window.scrollTo({top:0,behavior:'instant'});
    if(['scales','chords'].includes(question.kind))play(question.notes,null,true);
  }
  function render(){
    const q=question,audio=q.kind==='scales'||q.kind==='chords',solfege=q.kind==='solfege';
    $('kind-label').textContent=ENGLISH[q.kind];$('question-count').textContent=totalQuestions()?`${solfege?'小節':'題目'} ${records.length+1} / ${totalQuestions()}`:'練習';
    $('notation').hidden=audio;$('playback').hidden=!audio;$('prompt').textContent=q.prompt;$('answers').hidden=solfege;$('solfege-form').hidden=!solfege;
    $('confirm-solfege').hidden=!solfege;$('skip-button').disabled=false;$('feedback').className='feedback quiet';$('feedback').textContent=solfege?'依序填入四個唱名':'選擇答案';
    $('retry-hint').hidden=true;$('retry-hint').replaceChildren();
    $('explanation').hidden=true;$('explanation').open=false;$('answers').classList.toggle('listening',audio);$('answers').replaceChildren();
    $('session-note').textContent=topic==='custom'?'自選題庫 · 答錯看提示重試 · 可跳過 · 每次答錯都計次':topic==='exam'?'音名 10 · 大調 8 · 小調 6 · 聽辨 9':solfege?'首調唱名，不提供起始音節。':'答對自動換題 · 答錯重試 · 可跳過 · 每次答錯都計次';
    if(!audio)renderStaff(q);
    if(solfege){
      $('solfege-fields').replaceChildren();for(let i=0;i<4;i++){const label=document.createElement('label');label.textContent='音符 '+(i+1);const input=document.createElement('input');input.name='syllable-'+i;input.maxLength=5;input.autocomplete='off';input.autocapitalize='none';input.spellcheck=false;input.setAttribute('aria-label','第 '+(i+1)+' 個唱名');input.required=true;label.append(input);$('solfege-fields').append(label);}
    }else{
      q.options.forEach(option=>{const button=document.createElement('button');button.type='button';button.className='answer';button.dataset.answer=option.id;button.setAttribute('aria-label',audio?option.label:option.label+(q.kind==='major'?' 大調':q.kind==='minor'?' 小調':''));button.textContent=q.kind==='minor'?option.label.toLowerCase():option.label;
        if(audio){const small=document.createElement('small');small.textContent=option.en;button.append(small);}button.onclick=()=>grade([option.id]);$('answers').append(button);});
    }
    score();
  }
  function renderStaff(q){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 -65 640 345');svg.setAttribute('role','img');
    const description=q.kind==='notes'?`${q.clef==='treble'?'高音':'低音'}譜號，一個待辨認音符`:q.kind==='solfege'?`${q.clef==='treble'?'高音':'低音'}譜號，${Math.abs(q.key.count)} 個${q.key.count<0?'降':'升'}記號，四個待填唱名的音符`:`${q.clef==='treble'?'高音':'低音'}譜號，${q.key.count===0?'無升降記號':Math.abs(q.key.count)+' 個'+(q.key.count>0?'升':'降')+'記號'}`;
    svg.setAttribute('aria-label',description);
    function el(tag,attrs,text){const node=document.createElementNS(ns,tag);for(const[k,v]of Object.entries(attrs))node.setAttribute(k,v);if(text)node.textContent=text;svg.append(node);return node;}
    for(let i=0;i<5;i++)el('line',{x1:28,x2:612,y1:45+i*26,y2:45+i*26,stroke:'currentColor','stroke-width':1.3});
    if(q.clef==='treble')el('text',{x:43,y:149,'font-size':150,'font-family':'"Segoe UI Symbol","Noto Music",serif'},'𝄞');
    else {el('path',{d:'M48 83c-19-26 23-45 38-16 16 33-16 68-44 78 29-19 39-43 35-62-4-22-31-22-29 0Z',fill:'currentColor'});el('circle',{cx:51,cy:76,r:6,fill:'currentColor'});el('circle',{cx:102,cy:58,r:3,fill:'currentColor'});el('circle',{cx:102,cy:84,r:3,fill:'currentColor'});}
    function accidental(symbol,x,y){if(symbol==='♯'){el('path',{d:`M${x-4} ${y-15}v31M${x+4} ${y-18}v31`,stroke:'currentColor','stroke-width':1.8,fill:'none'});el('path',{d:`M${x-10} ${y-3}l20-4M${x-10} ${y+6}l20-4`,stroke:'currentColor','stroke-width':3.3,fill:'none'});}else if(symbol==='♭')el('path',{d:`M${x-3} ${y-24}v33c22-11 15-26 0-12`,stroke:'currentColor','stroke-width':2.2,fill:'none','stroke-linejoin':'round'});}
    if(q.key)C.signaturePositions(q.key.count,q.clef).forEach((position,i)=>accidental(q.key.count>0?'♯':'♭',133+i*25,45+position*13));
    const notes=q.kind==='notes'?[q.note]:q.notation||[];
    notes.forEach((note,i)=>{
      const position=(q.clef==='treble'?38:26)-note.diatonic,y=45+position*13,x=q.kind==='notes'?342:285+i*85;
      for(let p=-2;p>=position;p-=2)el('line',{x1:x-20,x2:x+20,y1:45+p*13,y2:45+p*13,stroke:'currentColor','stroke-width':1.3});
      for(let p=10;p<=position;p+=2)el('line',{x1:x-20,x2:x+20,y1:45+p*13,y2:45+p*13,stroke:'currentColor','stroke-width':1.3});
      if(note.accidental)accidental(note.accidental,x-25,y);
      el('ellipse',{cx:x,cy:y,rx:13,ry:9,fill:'currentColor',transform:`rotate(-18 ${x} ${y})`});
      const up=position>=4;el('line',{x1:x+(up?11:-11),x2:x+(up?11:-11),y1:y,y2:y+(up?-60:60),stroke:'currentColor','stroke-width':2});
    });
    if(q.kind==='solfege')el('line',{x1:612,x2:612,y1:45,y2:149,stroke:'currentColor','stroke-width':1.3});
    $('notation').replaceChildren(svg);
  }
  function chips(item,root=60,down=false){const names=C.spelledNotes(item,root,down),degrees=down?[...item.degrees].reverse():item.degrees;return '<div class="note-chips">'+names.map((name,i)=>`<span class="note-chip">${name}<small>${degrees[i]}</small></span>`).join('')+'</div>';}
  function labelsFor(q,answers){if(q.kind==='solfege')return answers.join(' – ');return answers.map(id=>q.options.find(o=>o.id===id)?.label||id).join('、');}
  function completeQuestion(skipped=false){
    graded=true;
    const correct=!skipped;
    const attemptResults=attempts.length?attempts.map(answer=>C.isCorrect(question,answer)):[false];
    records.push({question,answers:[...(attempts[0]||[])],correct,skipped,attempts:attempts.length,attemptResults,history:attempts.map(answer=>[...answer])});
    if(skipped&&!attempts.length)stats.total++;
    save();score();
  }
  function keySignatureHint(q){
    if(!['major','minor'].includes(q.kind))return '';
    const count=q.key.count;
    if(count===0){
      return q.kind==='major'
        ? '提示｜沒有升降記號\n回想只用自然音的大調，依全、全、半、全、全、全、半找主音。'
        : '提示｜沒有升降記號\n先找出同調號的大調，再從大調主音往下數兩個音名，找到關係小調。';
    }
    if(count>0){
      return q.kind==='major'
        ? '提示｜♯ 升記號・大調\n把最右邊的 ♯ 當作 Si，往上一個音名找 Do。\n檢查找到的音是否也在升記號名單內；若有，記得補上 ♯。'
        : '提示｜♯ 升記號・小調\n把最右邊的 ♯ 當作 Si，往下一個音名找 La。\n檢查找到的音是否也在升記號名單內；若有，記得補上 ♯。';
    }
    if(count===-1){
      return q.kind==='major'
        ? '提示｜只有 1 個 ♭・大調\n這是特殊情況，不能使用「倒數第二個 ♭」。\n回想只把 Si 降低半音的大調音階，依全、全、半、全、全、全、半找主音。'
        : '提示｜只有 1 個 ♭・小調\n先回想只有 Si♭ 的大調，再從大調主音往下數兩個音名。\n找到的音若在降記號名單內，記得補上 ♭。';
    }
    return q.kind==='major'
      ? '提示｜♭ 降記號・大調\n找倒數第二個 ♭，該音連同 ♭ 就是大調主音。'
      : '提示｜♭ 降記號・小調\n先用倒數第二個 ♭ 找同調號的大調，再從大調主音往下數兩個音名。\n找到的音若在降記號名單內，記得補上 ♭。';
  }
  function listeningHint(q){
    if(!['scales','chords'].includes(q.kind))return '';
    const bank=q.kind==='chords'?C.CHORDS:C.SCALES;
    const heading=q.kind==='chords'
      ? '提示｜先聽三音，再比較五音：大三度為 4 個半音，小三度為 3 個半音。'
      : '提示｜先分辨音數，再聽第三、六、七級的變化。';
    const rows=bank.map(item=>item.name+'：'+item.degrees.join(' – ')+'\n'+item.solfege.join(' – ')+'\n'+item.tip);
    return heading+'\n\n'+rows.join('\n\n')+'\n\n唱名以根音／主音為 Do；實際題目可能移調。可再播放一次比較。';
  }
  function renderHint(q,text){
    const container=$('retry-hint');container.replaceChildren();
    if(!text)return;
    if(!['scales','chords'].includes(q.kind)){
      const copy=document.createElement('p');copy.className='hint-copy';copy.textContent=text;container.append(copy);return;
    }
    const intro=document.createElement('p');intro.className='hint-copy';
    intro.textContent='以 C 為共同主音，比較音名、唱名和級數。藍框標示降音，綠框標示升音；實際題目可能移調。';container.append(intro);
    const bank=q.kind==='chords'?C.CHORDS:[...C.SCALES,{...C.SCALES.find(item=>item.id==='natural'),name:'旋律小調（下行）',en:'Melodic minor ↓',down:true}];
    for(const item of bank){
      const section=document.createElement('section');section.className='hint-chart';
      const title=document.createElement('h3');title.textContent=item.name+' · '+item.en;section.append(title);
      const notes=C.spelledNotes(item,60,item.down);
      const syllables=item.down?[...item.solfege].reverse():item.solfege;
      const degrees=item.down?[...item.degrees].reverse():item.degrees;
      const wrap=document.createElement('div');wrap.className='hint-table-wrap';
      const table=document.createElement('table');table.setAttribute('aria-label',item.name+' 音名唱名級數對照');
      for(const [label,values] of [['音名',notes],['唱名',syllables],['級數',degrees]]){
        const row=document.createElement('tr');const heading=document.createElement('th');heading.scope='row';heading.textContent=label;row.append(heading);
        values.forEach((value,index)=>{const cell=document.createElement('td');cell.textContent=value;cell.className=degrees[index].includes('♭')?'flat':degrees[index].includes('♯')?'sharp':'';row.append(cell);});table.append(row);
      }
      wrap.append(table);section.append(wrap);const tip=document.createElement('p');tip.textContent=item.down?'下行回到自然小調，音與自然小調下行相同。':item.tip;section.append(tip);container.append(section);
    }
  }
  function grade(answers){
    if(graded)return;
    stopAudio();
    attempts.push([...answers]);
    const correct=C.isCorrect(question,answers);
    stats.total++;stats.correct+=Number(correct);save();score();
    const hint=correct?'':(keySignatureHint(question)||listeningHint(question));
    renderHint(question,hint);
    $('retry-hint').hidden=!hint;
    $('feedback').className='feedback'+(correct?'':' error');
    $('feedback').textContent=correct?'✓ 正確，下一題…':`× 再試一次（本題已錯 ${attempts.length} 次），或按跳過。`;
    if(question.kind==='solfege'){
      const inputs=[...document.querySelectorAll('#solfege-fields input')];
      inputs.forEach((input,i)=>{
        input.disabled=correct;
        input.className=C.isCorrect({...question,correct:[question.correct[i]]},[input.value])?'correct':'wrong';
      });
      if(!correct)inputs.find(input=>input.className==='wrong')?.focus();
    }else{
      document.querySelectorAll('.answer').forEach(button=>{
        button.disabled=correct;
        button.classList.toggle('is-wrong',attempts.some(attempt=>attempt.includes(button.dataset.answer))&&!question.correct.includes(button.dataset.answer));
        button.classList.toggle('is-correct',correct&&answers.includes(button.dataset.answer));
      });
    }
    if(!correct)return;
    completeQuestion();
    $('confirm-solfege').hidden=true;
    $('skip-button').disabled=true;
    advanceTimer=setTimeout(next,1200);
  }
  function skipQuestion(){
    if(graded)return;
    stopAudio();
    completeQuestion(true);
    next();
  }
  function showResults(){
    clearTimeout(advanceTimer);advanceTimer=null;
    stopAudio();clearInterval(clock);clock=null;$('practice').hidden=true;$('results').hidden=false;$('practice-layout').classList.add('is-results');const result=C.score(records),wrong=records.filter(r=>!r.correct||r.attemptResults.some(result=>!result));
    $('results').innerHTML=`<h2>${retry?'錯題重練':LABELS[topic]}完成</h2><p class="result-score">${result.correct} / ${result.total}</p><p class="quiet">每次作答正確率 ${result.accuracy}%${topic==='solfege'?' · 每小節全對得 1 分':''}</p><div id="breakdown" class="breakdown"></div><div class="result-actions"><button class="primary" type="button" id="again">重新練習</button>${wrong.length?'<button type="button" id="retry">只練錯題（'+wrong.length+'）</button>':''}</div><details><summary>查看作答紀錄</summary><div id="review-list"></div></details>`;
    if(topic==='exam'){
      for(const kind of ['notes','major','minor','listening']){const group=records.filter(r=>kind==='listening'?['scales','chords'].includes(r.question.kind):r.question.kind===kind),s=C.score(group);const span=document.createElement('span');span.textContent=`${kind==='listening'?'聽辨':LABELS[kind]} ${s.correct}/${s.total}`;$('breakdown').append(span);}
    }
    records.forEach((record,i)=>{const row=document.createElement('div');row.className='review-row';row.textContent=`${record.correct?'✓':'×'} ${i+1}. ${LABELS[record.question.kind]}：${labelsFor(record.question,record.question.correct)}`;const small=document.createElement('small');small.textContent=record.skipped?'已跳過':`作答 ${record.attempts} 次 · 答錯 ${record.attemptResults.filter(result=>!result).length} 次`;row.append(small);$('review-list').append(row);});
    $('again').onclick=reset;if($('retry'))$('retry').onclick=()=>{$('practice-layout').classList.remove('is-results');retry=C.shuffle(wrong.map(r=>r.question));records=[];started=Date.now();$('practice').hidden=false;$('results').hidden=true;setClock();next();};window.scrollTo({top:0,behavior:'instant'});
  }
  function openDialog(id){$('menu-dialog').close();$(id).showModal();}
  function openBank(){
    stopAudio();clearTimeout(advanceTimer);advanceTimer=null;clearInterval(clock);clock=null;
    $('home-view').hidden=false;$('practice-layout').hidden=true;question=null;
    window.scrollTo({top:0,behavior:'instant'});
    $('bank-options').replaceChildren();$('bank-error').textContent='';
    $('custom-length').value=String(customLength);
    for(const kind of ['notes','major','minor','scales','chords','solfege']){
      const group=document.createElement('section');group.className='bank-group';

      const entries=C.BANK.filter(entry=>entry.kind===kind);
      const summary=document.createElement('h3');summary.textContent=LABELS[kind]+'（'+entries.length+' 項）';group.append(summary);
      const items=document.createElement('div');items.className='bank-items';
      for(const entry of entries){
        const label=document.createElement('label');label.className='check';
        const input=document.createElement('input');input.type='checkbox';input.name='bank';input.value=entry.id;input.checked=bankSelection.includes(entry.id);
        const text=document.createElement('span');text.textContent=entry.name;label.append(input,text);items.append(label);
      }
      for(const [label,checked] of [['本組全選',true],['本組取消',false]]){
        const button=document.createElement('button');button.type='button';button.textContent=label;
        button.onclick=()=>items.querySelectorAll('input').forEach(input=>input.checked=checked);group.append(button);
      }
      group.append(items);$('bank-options').append(group);
    }

  }
  $('open-bank').onclick=openBank;
  $('bank-all').onclick=()=>document.querySelectorAll('#bank-options input').forEach(input=>input.checked=true);
  $('bank-none').onclick=()=>document.querySelectorAll('#bank-options input').forEach(input=>input.checked=false);
  $('bank-form').onsubmit=event=>{
    event.preventDefault();
    const selected=[...document.querySelectorAll('#bank-options input:checked')].map(input=>input.value);
    if(!selected.length){$('bank-error').textContent='請至少勾選一個要練習的項目。';return;}
    bankSelection=C.cleanBank(selected);customLength=Number($('custom-length').value);save();
    $('topic').value='custom';setTopic('custom');
  };
  $('menu-button').onclick=()=>$('menu-dialog').showModal();$('topic').onchange=e=>setTopic(e.target.value);$('skip-button').onclick=skipQuestion;
  $('solfege-form').onsubmit=e=>{e.preventDefault();grade([...document.querySelectorAll('#solfege-fields input')].map(input=>input.value));};
  $('open-guide').onclick=()=>openDialog('guide-dialog');$('open-settings').onclick=()=>{const form=$('settings-form');for(const[k,v]of Object.entries(settings)){const input=form.elements.namedItem(k);if(input.type==='checkbox')input.checked=v;else input.value=v;}$('volume-value').value=settings.volume+'%';$('tempo-value').value=settings.tempo+'%';openDialog('settings-dialog');};
  $('settings-form').onsubmit=e=>{e.preventDefault();const raw=Object.fromEntries(new FormData(e.currentTarget));for(const name of ['length','accidentals','volume','tempo'])raw[name]=Number(raw[name]);for(const name of ['noteAccidentals','timer'])raw[name]=e.currentTarget.elements.namedItem(name).checked;settings=C.cleanSettings(raw);save();$('settings-dialog').close();reset();};
  $('settings-form').elements.namedItem('volume').oninput=e=>{settings.volume=Number(e.target.value);$('volume-value').value=settings.volume+'%';if(master)master.gain.setTargetAtTime(settings.volume/100*.6,context.currentTime,.02);save();};
  $('settings-form').elements.namedItem('tempo').oninput=e=>{settings.tempo=Number(e.target.value);$('tempo-value').value=settings.tempo+'%';save();};
  $('restart').onclick=()=>{$('menu-dialog').close();reset();};
  $('finish-button').onclick=()=>{
    if(!records.length&&!attempts.length){toast('先作答一題，再查看成績。');return;}
    if(totalQuestions()&&!confirm('提前結束並查看目前成績？'))return;
    if(!graded&&attempts.length)completeQuestion(true);
    showResults();
  };
  document.querySelectorAll('[data-close]').forEach(button=>button.onclick=()=>button.closest('dialog').close());
  document.querySelectorAll('dialog').forEach(dialog=>{dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();});if(dialog.id==='atlas-dialog')dialog.addEventListener('close',stopAudio);});
  $('reflection').value=reflection;$('reflection').oninput=e=>{reflection=e.target.value;$('reflection-status').textContent=save()?'已自動儲存在本機':'本機儲存失敗，請勿關閉頁面。';};
  $('open-atlas').onclick=()=>{
    const descending={...C.SCALES[2],id:'melodic-down',name:'旋律小調（下行）',en:'Melodic minor ↓',down:true,tip:'下行回到自然小調，兩者的音完全相同。'};$('atlas-body').replaceChildren();
    [...C.SCALES,descending,...C.CHORDS].forEach(item=>{const section=document.createElement('section');section.className='reference-section';section.innerHTML=`<div class="reference-head"><h3>${item.name}</h3><button type="button" aria-label="播放${item.name}">播放</button></div>${chips(item,60,item.down)}<p class="quiet">${item.tip}</p>`;section.querySelector('button').onclick=e=>{if(atlasButton===e.currentTarget&&playing){stopAudio();return;}const notes=item.intervals.map(n=>n+60);if(item.down)notes.reverse();play(notes,e.currentTarget);};$('atlas-body').append(section);});openDialog('atlas-dialog');
  };

  async function getAudio(){
    if(!context){const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)throw new Error('此瀏覽器不支援聲音合成，請使用新版 Safari、Chrome 或 Edge。');context=new Audio();master=context.createGain();master.gain.value=settings.volume/100*.6;const limiter=context.createDynamicsCompressor();limiter.threshold.value=-9;limiter.knee.value=8;limiter.ratio.value=5;master.connect(limiter);limiter.connect(context.destination);wave=context.createPeriodicWave(new Float32Array(7),new Float32Array([0,1,.35,.16,.08,.04,.015]));}
    if(context.state!=='running')await context.resume();if(context.state!=='running')throw new Error('聲音尚未啟用，請再點一次播放。');return context;
  }
  function stopAudio(){
    playToken++;timers.forEach(clearTimeout);timers=[];for(const{osc,gain}of activeNodes){try{gain.gain.cancelScheduledValues(context.currentTime);gain.gain.setTargetAtTime(.0001,context.currentTime,.008);osc.stop(context.currentTime+.04);}catch{}}activeNodes=[];playing=false;
    $('play-button').setAttribute('aria-label','播放題目');$('play-button').querySelector('use').setAttribute('href','#i-play');$('phase').textContent=settings.playback==='both'?'先逐音，再一起播放':settings.playback==='sequence'?'逐音播放':'同時播放';if(atlasButton){atlasButton.textContent='播放';atlasButton=null;}
  }
  function scheduleNote(ctx,event,start){
    const osc=ctx.createOscillator(),gain=ctx.createGain();osc.setPeriodicWave(wave);osc.frequency.value=440*2**((event.midi-69)/12);const at=start+event.at,amplitude=.34/Math.sqrt(event.voices);
    gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(amplitude,at+.012);gain.gain.exponentialRampToValueAtTime(amplitude*.48,at+.14);gain.gain.exponentialRampToValueAtTime(.0001,at+event.duration+.18);osc.connect(gain);gain.connect(master);
    osc.onended=()=>{osc.disconnect();gain.disconnect();activeNodes=activeNodes.filter(node=>node.osc!==osc);};activeNodes.push({osc,gain});osc.start(at);osc.stop(at+event.duration+.2);
  }
  async function play(notes,button=null,automatic=false){
    stopAudio();const token=playToken;
    const notice=automatic?setTimeout(()=>{
      if(token===playToken&&!playing)$('phase').textContent='請點播放按鈕，允許瀏覽器啟用聲音。';
    },1500):null;
    if(notice)timers.push(notice);
    try{const ctx=await getAudio();clearTimeout(notice);if(token!==playToken)return;playing=true;atlasButton=button;if(button)button.textContent='停止';$('play-button').setAttribute('aria-label','停止播放');$('play-button').querySelector('use').setAttribute('href','#i-stop');
      const playback=C.planPlayback(notes,settings.tempo,settings.playback),start=ctx.currentTime+.045;playback.events.forEach(event=>scheduleNote(ctx,event,start));playback.phases.forEach(phase=>timers.push(setTimeout(()=>{if(token===playToken)$('phase').textContent=phase.name==='sequence'?'逐音播放中…':'同時播放中…';},(phase.at+.045)*1000)));timers.push(setTimeout(()=>{if(token===playToken)stopAudio();},(playback.duration+.045)*1000));
    }catch(error){if(token===playToken){stopAudio();toast(error.message||'無法播放聲音，請再試一次。');}}
  }
  $('play-button').onclick=()=>playing?stopAudio():play(question.notes);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape')stopAudio();if(!question||document.querySelector('dialog[open]')||e.ctrlKey||e.metaKey||e.altKey||e.repeat||e.target.isContentEditable||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||!$('results').hidden)return;
    const control=e.target.closest('button,a');if(control&&!control.classList.contains('answer')&&(e.key==='Enter'||e.code==='Space'))return;
    if(e.code==='Space'&&question.notes&&question.kind!=='solfege'){e.preventDefault();playing?stopAudio():play(question.notes);}else if(!graded&&['notes','major','minor'].includes(question.kind)&&/^[a-g]$/i.test(e.key)){e.preventDefault();grade([e.key.toUpperCase()]);}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAudio();});window.addEventListener('pagehide',stopAudio);$('topic').value=topic;openBank();
})();
