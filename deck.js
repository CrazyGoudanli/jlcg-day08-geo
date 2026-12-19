'use strict';
(()=>{
const $=q=>document.querySelector(q);
const stage=$('#stage'), page=$('#page'), rail=$('#controls'), layer=$('#layer');
const role=new URLSearchParams(location.search).get('jl');
const peer=role==='aud'?window.opener:window.parent;
const count=titles.length-1;
const clamp=n=>Math.max(1,Math.min(count,Math.trunc(+n)||1));
const hashPage=()=>clamp(location.hash.match(/^#p(\d+)$/)?.[1]);
let p=hashPage(), modal='', pip=null, sound=false, tone, timer, relay, notice, focusBack;
const memory=Array.from({length:count+1},()=>({}));
const scale=()=>stage.style.setProperty('--scale',Math.min(innerWidth/1600,innerHeight/900));
scale();addEventListener('resize',scale);
if(role)stage.classList.add('embed');
if(role==='next'||matchMedia('(prefers-reduced-motion:reduce)').matches)stage.classList.add('calm');
try{document.documentElement.classList.toggle('light',localStorage.getItem('jl-theme')==='light')}catch{}
const esc=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function toast(t){
  const el=$('#notice');clearTimeout(notice);el.textContent=t;el.hidden=false;
  notice=setTimeout(()=>el.hidden=true,3200);
}
function chime(){
  if(!sound)return;
  try{
    tone??=new AudioContext();
    const osc=tone.createOscillator(),amp=tone.createGain(),time=tone.currentTime;
    osc.type='sine';osc.frequency.setValueAtTime(540,time);osc.frequency.exponentialRampToValueAtTime(810,time+.09);
    amp.gain.setValueAtTime(.04,time);amp.gain.exponentialRampToValueAtTime(.001,time+.19);
    osc.connect(amp).connect(tone.destination);osc.start();osc.stop(time+.2);
  }catch{}
}
const topic=()=>chapters[chapter(p)][1]+(inWriting(p)?'　/　'+writingTitle:'');
function controls(){
  rail.innerHTML=btn('menu',icon('menu',26)+'目录')+`<span class="label">${chapterArt[p]?'GEO 流量实战':topic()+'　/　'+titles[p]}</span>`+
    (role?(role==='aud'?btn('fullscreen','全屏放映','aud-full'):''):btn('settings',icon('opts',25)+'演示','','演示设置')+btn('fullscreen',icon('full',25),'','全屏 · F'))+
    btn('prev',icon('prev'),'turn','上一页')+`<span class="count"><b>${pad(p)}</b> / ${count}</span>`+btn('next',icon('next'),'turn','下一页');
  rail.querySelector('[data-do=prev]').disabled=p===1;
  rail.querySelector('[data-do=next]').disabled=p===count;
  stage.style.setProperty('--progress',p/count*100+'%');
  if(pip&&!pip.closed){
    pip.document.querySelector('b').textContent=pad(p)+' / '+count+'　'+titles[p];
    pip.document.querySelector('p').textContent=titles[p+1]?'下一页　'+titles[p+1]:'全课结束';
  }
}
function show(n,force=false){
  const next=clamp(n);
  if(!force&&p===next)return;
  closeLayer(false);clearInterval(relay);memory[p].play=false;
  $('#notice').hidden=true;p=next;
  stage.classList.toggle('hero',!!chapterArt[p]);
  page.className='p'+p+(inWriting(p)?' writing':'');page.setAttribute('aria-label',titles[p]);page.dataset.noteKey=noteKey(p);
  paint();controls();
  void page.offsetWidth;page.classList.add('enter');
  try{history.replaceState(null,'','#p'+p)}catch{}
  dispatchEvent(new CustomEvent('geo:slide',{detail:p}));
  chime();sendState();
}
function paint(){
  const old=document.activeElement?.dataset?.do;
  page.innerHTML=chapterArt[p]?renderOpener(p):screens[p](memory[p]);
  if(old)page.querySelector('[data-do="'+old+'"]')?.focus({preventScroll:true});
}
function ranking(s){
  const temp=document.createElement('div');temp.innerHTML=seo(s);
  const dest=$('.browser');
  temp.querySelectorAll('.result').forEach((row,i)=>{
    const current=dest.querySelectorAll('.result')[i];
    current.style.cssText=row.style.cssText;
    current.querySelector('b').textContent=row.querySelector('b').textContent;
    current.querySelector('i').style.width=row.querySelector('i').style.width;
    current.querySelector('small').textContent=row.querySelector('small').textContent;
  });
  dest.querySelector('.under .primary').textContent=temp.querySelector('.under .primary').textContent;
}
function menu(){
  const item=(n,label=titles[n])=>btn('go:'+n,`<small>${pad(n)}</small>${label}`,'','',p===n);
  return `<div class="menu"><h2>课程目录</h2>${chapters.map(([first,heading],j)=>{
    const until=chapters[j+1]?.[0]??count+1;
    if(first===7){
      const [book,label,start]=map2[2];
      return `<div class="toc-group toc-method">
        ${goBtn(first,heading,'group-title')}
        <div>
          ${item(7,'章节开场')}${item(8,'三步总览')}
          ${map2.slice(0,2).map(([,name,n])=>item(n,name)).join('')}
        </div>
        ${btn('go:'+start,art(book,40)+label,'toc-parent','进入'+label,inWriting(p))}
        <nav class="toc-writing" aria-label="${label}的四个环节">
          ${writingSteps.map(({page})=>item(page)).join('')}
        </nav>
      </div>`;
    }
    const links=titles.slice(first,until).map((label,i)=>item(first+i,label));
    return `<div class="toc-group">${goBtn(first,heading,'group-title')}<div>${links.join('')}</div></div>`;
  }).join('')}</div>`;
}
function settings(){
  return `<h3>演示设置</h3>${['present','pip','theme','motion','audio'].map((cmd,i)=>btn(cmd,
    ['演讲者模式','讲师小窗','投屏配色','动画效果','翻页音效'][i]+`<span>${['⌘ / Ctrl + E',pip&&!pip.closed?'关闭':'打开',document.documentElement.classList.contains('light')?'浅色':'深色',stage.classList.contains('calm')?'精简':'完整',sound?'开':'关'][i]}</span>`)).join('')}`;
}
function task(){
  const hw=HOMEWORK[p], audience=role==='aud';
  const lock=audience?'<span class="task-lock" id="task-lock" hidden></span>':
    '<button type="button" class="task-lock" id="task-lock" disabled>读取状态…</button>';
  const auth=audience?'':`<form id="task-auth" hidden>
      <input aria-label="老师控场口令" type="password" placeholder="老师控场口令" autocomplete="off" required>
      <button type="submit" class="secondary">确认</button>
    </form>`;
  return `<div class="task-text"><small>${hw.badge}</small><h2>${hw.title}</h2>
    ${hw.steps.map(([step,sub],i)=>`<div class="assignment"><b>${pad(i+1)}</b><div>${step}<p>${sub}</p></div></div>`).join('')}
    <aside><small>${hw.demoTag}</small>${hw.demo.map(line=>`<p>${line}</p>`).join('')}</aside></div>
    <div class="clockbox">
      ${lock}
      <div class="clock-art">${art('clock',128)}${auth}</div>
      <strong id="time" role="timer"></strong>
      ${audience?'':`<div class="minute-keys">${btn('minute:-1','−1 分钟')+btn('minute:1','+1 分钟')}</div>
      ${btn('timer','开始计时','primary')+btn('resetTimer',icon('replay',24)+'重置','link-btn')+
      btn('hud',BOT_HIRES[p]?'组队进度':'学员提交实况','secondary')}`}
    </div>`;
}

// 两组练习分别沿用学员端的索引。放映窗口只接收状态，不接收老师的口令。
function drawTaskLock(el,open){
  el.hidden=typeof open!=='boolean';
  if(el.hidden)return;
  el.classList.toggle('unlocked',open);
  const status=open?'已解锁':'已锁定', action=open?'锁定':'解锁';
  el.innerHTML=`<svg width="24" height="24" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0${open?'':'v3'}M12 15v2"/></svg>${status}`;
  if(role!=='aud'){
    el.setAttribute('aria-label',status+'，点击'+action+'本练习');
    el.innerHTML+=`<span>${action}</span>`;
  }
}
let unwatchTask;
async function connectTaskLock(){
  const el=$('#task-lock'), slide=p, state=memory[p];
  if(role==='aud'){drawTaskLock(el,state.taskOpen);return}
  const api=window.GEOClassroomSync, prompts=window.GEOClassroomPrompts;
  const field=BOT_HIRES[slide]?'unlockedBots':'unlockedHw';
  const steps=BOT_HIRES[slide]?prompts.TEAM_STEPS:prompts.HW_STAGES;
  const index=steps.findIndex(step=>step.slide===slide);
  const auth=$('#task-auth'), input=auth.querySelector('input');
  const read=()=>Boolean(api.getSnapshot().room[field]?.[index]);
  function render(){
    if(!el.isConnected)return;
    const open=read();
    drawTaskLock(el,open);
    if(open!==state.taskOpen){state.taskOpen=open;sync()}
  }
  function setBusy(value){
    el.disabled=input.disabled=auth.querySelector('button').disabled=value;
  }
  async function refresh(){
    setBusy(true);
    try{
      await window.GEOClassroomHUD.ready;
      if(!el.isConnected)return;
      if(!await api.refreshNow())throw new Error();
      if(!el.isConnected)return;
      unwatchTask=api.subscribe(render);
      el.onclick=()=>{
        if(api.isTeacherAuthed())toggle();
        else{auth.hidden=false;input.focus()}
      };
    }catch{
      el.textContent='读取失败 · 重试';
      el.onclick=refresh;
    }finally{setBusy(false)}
  }
  async function toggle(){
    if(el.disabled)return;
    const desired=!read();
    setBusy(true);
    try{
      if(!api.isTeacherAuthed()){
        try{await api.loginTeacher(input.value)}
        catch{toast('口令验证失败，请重试');return}
      }
      auth.hidden=true;
      if(!el.isConnected)return;
      // 先读最新进度，以免覆盖浮窗或另一台电脑刚解锁的其他步骤。
      if(!await api.refreshNow())throw new Error();
      if(!el.isConnected)return;
      const bits=api.getSnapshot().room[field].slice();
      if(Boolean(bits[index])!==desired){
        bits[index]=desired;
        await api.updateRoom({[field]:bits});
      }
      const local=api.getSnapshot().mode==='local';
      if(el.isConnected)toast((local?'仅本机':'')+(desired?'已解锁':'已锁定')+' · '+(steps[index].name||steps[index].title));
    }catch{
      if(el.isConnected)toast('同步失败，请检查网络后重试');
    }finally{
      input.value='';
      setBusy(false);
      render();
      if(!auth.hidden)input.focus();
    }
  }
  auth.onsubmit=e=>{e.preventDefault();toggle()};
  await refresh();
}
const seconds=s=>s.end?Math.max(0,Math.ceil((s.end-Date.now())/1000)):s.left??HOMEWORK[p].sec;
function tick(){
  const s=memory[p],t=seconds(s);
  if(!t&&s.end){s.end=0;s.left=0;chime()}
  $('#time').textContent=pad(Math.floor(t/60))+':'+pad(t%60);
  $('#time').classList.toggle('warn',t<=10);
  if(role==='aud')return;
  $('[data-do="minute:-1"]').disabled=t===0;
  $('[data-do=timer]').textContent=s.end?'暂停':!t?'再来一次':s.started?'继续计时':'开始计时';
}
function adjustTime(s,minutes){
  const delta=minutes*60;
  if(s.end && seconds(s)>0)s.end+=1000*delta;
  else{const remaining=seconds(s);s.end=0;s.left=Math.max(0,remaining+delta)}
  tick();sync();
}
function openLayer(kind){
  if(!modal)focusBack=document.activeElement?.dataset?.do;
  modal=kind;const bot=BOT_HIRES[p];
  let body;
  if(kind==='task')body=task();
  if(kind==='menu')body=menu();
  if(kind==='settings')body=settings();
  if(kind==='prompt')body=`<div class="prompt-head"><h3>${bot.modalTitle}</h3>${btn('hire',icon('copy')+'复制指令','primary')}</div><pre tabindex="0">${esc(bot.prompt)}</pre>`;
  if(kind==='manual')body=`<div class="prompt-head"><h3>手动复制</h3></div><pre tabindex="0">${esc(memory[p].copyFallback)}</pre>`;
  if(kind==='photo')body=`<div class="full-shot">${photo(memory[p].photo||0)}</div>${btn('zoom',icon('zoom')+'切换缩放','secondary')}`;
  layer.hidden=false;page.inert=rail.inert=true;
  layer.innerHTML=`<section role="dialog" aria-modal="true" aria-label="${{menu:'课程目录',settings:'演示设置',task:'课堂练习',photo:'原始截图',prompt:'角色提示词',manual:'手动复制'}[kind]}" class="dialog ${kind==='task'&&bot?'team-task ':''}${kind==='manual'?'prompt':kind}">${btn('close',icon('close',32),'close','关闭')}${body}</section>`;
  layer.querySelector('.close').focus({preventScroll:true});
  if(kind==='task'){clearInterval(timer);tick();timer=setInterval(tick,250);connectTaskLock()}
}
function closeLayer(restore=true){
  if(!modal)return;
  if(modal==='task'){
    const s=memory[p];s.left=seconds(s);s.end=0;clearInterval(timer);
    unwatchTask?.();unwatchTask=null;delete s.taskOpen;
  }
  layer.hidden=true;layer.innerHTML='';page.inert=rail.inert=false;modal='';
  if(restore&&focusBack)document.querySelector('[data-do="'+focusBack+'"]')?.focus({preventScroll:true});
}
async function copyText(txt,ok){
  const origin=p;
  let copied=false;
  try{await navigator.clipboard.writeText(txt);copied=true}catch{
    const box=document.createElement('textarea');box.value=txt;
    stage.append(box);box.select();
    try{copied=document.execCommand('copy')}catch{}
    box.remove();
  }
  if(p!==origin)return;
  if(copied){toast(ok);return}
  if(txt===BOT_HIRES[p]?.prompt)openLayer('prompt');
  else{memory[p].copyFallback=txt;openLayer('manual')}
  const text=$('#layer pre');
  if(text){const r=document.createRange();r.selectNodeContents(text);getSelection().removeAllRanges();getSelection().addRange(r)}
  toast('浏览器限制了复制，请按 ⌘C 或 Ctrl+C');
}
function toggle(s,k,i){s[k]??=[];s[k][i]=!s[k][i]}
function play(){
  const s=memory[22];clearInterval(relay);s.play=!s.play;
  if(!s.play)return;
  if(s.current===3)s.current=0;
  relay=setInterval(()=>{
    s.current=(s.current||0)+1;
    if(s.current===3){s.play=false;clearInterval(relay)}
    paint();sync();
  },2600);
}
function action(cmd){
  const [op,arg]=cmd.split(':'),i=+arg||0,s=memory[p];
  switch(op){
    case 'go':if(i===p){closeLayer();sync()}else show(i);return;
    case 'next':show(p+1);return;
    case 'prev':show(p-1);return;
    case 'fullscreen':full();return;
    case 'present':if(role)tell({type:'jl-cmd',cmd:'exit',from:role});else location.href='presenter.html#p'+p;return;
    case 'pip':smallWindow();closeLayer();return;
    case 'theme':{
      const isLight=document.documentElement.classList.toggle('light');
      try{localStorage.setItem('jl-theme',isLight?'light':'dark')}catch{}
      openLayer('settings');return;
    }
    case 'motion':stage.classList.toggle('calm');openLayer('settings');return;
    case 'audio':sound=!sound;chime();openLayer('settings');return;
    case 'close':closeLayer();sync();return;
    case 'photo':s.photo=i;openLayer(op);sync();return;
    case 'zoom':{
      const view=$('.full-shot'),zoomed=view.classList.toggle('enlarged');
      view.scrollLeft=0;view.scrollTop=zoomed?(s.photo?255:540):0;sync();return;
    }
    case 'task':case 'menu':case 'settings':case 'prompt':openLayer(op);sync();return;
    case 'minute':adjustTime(s,i);return;
    case 'timer':
      s.started=true;
      if(s.end){s.left=seconds(s);s.end=0}else s.end=Date.now()+1000*(seconds(s)||HOMEWORK[p].sec);
      tick();sync();return;
    case 'resetTimer':s.started=false;s.end=0;s.left=HOMEWORK[p].sec;tick();sync();return;
    case 'hud':
      // 看全班进度时，保留投屏上的作业与倒计时。
      window.GEOClassroomHUD?.open(BOT_HIRES[p]?'team':'monitor');
      return;
    case 'hire':copyText(BOT_HIRES[p].prompt,p===22?'已复制，先新建群聊勾选 5 位员工，再发进群。':`已复制，点「＋」新建「${BOT_HIRES[p].botName}」，再发到它的单聊。`);return;
    case 'copyExample':{
      const {ask,source}=roleCards[p];
      copyText([ask,source].filter(Boolean).join('\n\n'),'已复制照相馆示例，发给'+BOT_HIRES[p].botName+'试一试。');return;
    }
    case 'copyPost':{
      const a=PLATS[s.tab||0];copyText([a.h,a.l1,a.l2+'\n'+a.l3].join('\n\n').replace(/[【】]/g,''),'已复制'+a.name+'稿件，请核对后发布。');return;
    }
    case 'tab':s.tab=i;s.query=0;break;
    case 'seo':s.seo=i;s.rankClicks=0;break;
    case 'boost':case 'resetRank':
      s.rankClicks=op==='boost'?Math.min(7,(s.rankClicks||0)+1):0;ranking(s);sync();return;
    case 'query':s.query=((s.query||0)+1)%5;break;
    case 'proof':toggle(s,'proofs',s.tab||0);break;
    case 'fix':toggle(s,'fixed',i);break;
    case 'allFix':s.fixed=edits.map(()=>s.fixed?.filter(Boolean).length!==4);break;
    case 'pick':
      toggle(s,'picks',i);
      s.missed=s.picks[i]&&!queries.includes(practiceQuestions[i]);
      break;
    case 'fact':toggle(s,'facts',i);s.lastFact=s.facts[i]?i:null;break;
    case 'dispatch':clearInterval(relay);s.play=false;s.current=i;break;
    case 'play':play();break;
    case 'row':s.row=i;break;
    case 'verify':toggle(s,'verified',s.tab||0);break;
    default:return;
  }
  paint();sync();
}


async function full(){
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }catch{toast('请用浏览器的全屏功能放映。')}
}
async function smallWindow(){
  if(pip&&!pip.closed){pip.close();pip=null;return}
  try{if(window.documentPictureInPicture)pip=await documentPictureInPicture.requestWindow({width:390,height:190})}catch{}
  if(!pip||pip.closed)pip=window.open('','jl-pip','popup,width=390,height=190');
  if(!pip){toast('请在浏览器允许弹出窗口后打开讲师小窗。');return}
  const d=pip.document;d.title='讲师小窗';
  d.body.innerHTML='<b></b><p></p><button>上一页</button> <button>下一页</button>';
  d.body.style='background:#141518;color:white;padding:15px;font:18px sans-serif';
  d.querySelectorAll('button').forEach((b,i)=>{b.style='padding:10px 35px;border:0;border-radius:12px;background:#ffca39;font:600 16px sans-serif';b.onclick=()=>show(p+(i?1:-1))});
  d.onkeydown=keys;controls();
}
// 保持 presenter.html 的消息协议。按页传送演示状态，避免弹窗或重排后按 DOM 序号点错。
function tell(msg){if(role&&peer&&peer!==window)peer.postMessage(msg,'*')}
function sendState(){
  tell({type:'jl-state',role,cur:p-1,count,step:0,steps:0,title:titles[p],sec:topic(),k:'geo',key:noteKey(p),sub:'',links:[]});
  sync();
}
function sync(){
  if(role==='cur')tell({type:'jl-ev',ev:'state',cur:p-1,data:memory[p],modal,zoom:!!$('.enlarged')});
}
addEventListener('message',e=>{
  if(!role||e.source!==peer)return;
  const d=e.data||{};
  if(d.type==='jl-cmd'&&role==='cur'){
    if(d.cmd==='hello')sendState();
    if(d.cmd==='next'||d.cmd==='prev')action(d.cmd);
  }
  if(d.type==='jl-goto')show(d.cur+1);
  if(role!=='aud'||d.type!=='jl-ev'||d.cur!==p-1)return;
  if(d.ev==='scroll'){const el=$('.dialog pre, .full-shot');if(el){el.scrollTop=d.y;el.scrollLeft=d.x}return}
  if(d.ev!=='state')return;
  const old=memory[p];memory[p]=d.data;
  if(p===5&&!d.data.tab&&d.data.seo===2&&old.seo===2&&!old.tab)ranking(d.data);
  else paint();
  if(d.modal!==modal){closeLayer(false);if(d.modal)openLayer(d.modal)}
  if(modal==='task'){drawTaskLock($('#task-lock'),memory[p].taskOpen);tick()}
  $('.full-shot')?.classList.toggle('enlarged',d.zoom);
});
if(role==='cur')layer.addEventListener('scroll',e=>tell({type:'jl-ev',ev:'scroll',cur:p-1,x:e.target.scrollLeft,y:e.target.scrollTop}),true);
if(role==='aud')addEventListener('pagehide',()=>tell({type:'jl-bye'}));
function move(delta){
  if(role==='aud'&&peer&&!peer.closed)tell({type:'jl-cmd',cmd:delta>0?'next':'prev',from:role});
  else show(p+delta);
}
function keys(e){
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='e'){e.preventDefault();action('present');return}
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.key==='Escape'&&modal){action('close');return}
  if(modal)return;
  if(e.key===' '&&e.target.closest?.('button'))return;
  if(e.key.toLowerCase()==='f'){full();return}
  if(e.key.toLowerCase()==='m'){action('menu');return}
  if(p===5&&/^[1-3]$/.test(e.key)){action('tab:'+(+e.key-1));return}
  if(['ArrowRight','ArrowDown','PageDown',' '].includes(e.key)){e.preventDefault();move(1)}
  else if(['ArrowLeft','ArrowUp','PageUp'].includes(e.key)){e.preventDefault();move(-1)}
  else if(e.key==='Home')show(1);else if(e.key==='End')show(count);
}
addEventListener('keydown',keys);
stage.addEventListener('click',e=>{
  const hit=e.target.closest('[data-do]');
  if(hit){action(hit.dataset.do);if(e.detail>0)document.activeElement?.blur();return}
  if(e.target===layer){action('close');return}
  if(e.target.closest('.full-shot')){action('zoom');return}
  if(chapterArt[p]&&page.contains(e.target))move(1);
});
let wheelTime=0,scroll=0,fired=false;
addEventListener('wheel',e=>{
  if(modal||e.ctrlKey||!$('#geo-hud-mask')?.hidden)return;
  if(e.timeStamp-wheelTime>260){scroll=0;fired=false}
  wheelTime=e.timeStamp;if(fired)return;
  scroll+=(e.deltaX+e.deltaY)*(e.deltaMode===1?16:1);
  if(Math.abs(scroll)>35){fired=true;move(Math.sign(scroll))}
},{passive:true});
let touch;
addEventListener('touchstart',e=>touch=(modal||!$('#geo-hud-mask')?.hidden)?null:e.touches[0],{passive:true});
addEventListener('touchend',e=>{
  if(!touch||modal)return;
  const t=e.changedTouches[0],x=touch.clientX-t.clientX,y=touch.clientY-t.clientY;
  touch=null;const d=Math.abs(x)>Math.abs(y)?x:y;
  if(Math.abs(d)>48)move(Math.sign(d));
},{passive:true});
addEventListener('hashchange',()=>show(hashPage()));
window.__deck={count,show:index=>show(index+1)};
show(p,true);
if(role==='cur')setTimeout(sendState,500);
})();
