'use strict';
// 所有页码均使用投屏上显示的 1–25。保留已有提词键，兼容讲师保存过的个人提词。
const titles = ['','GEO 流量新战场','今天的三站','看见新流量','豆包推荐实拍','从 SEO 到 GEO','AI 怎么推荐门店',
  '打法与产出','内容三步法','定买单词','选发布平台','拿出证据','删掉空话','写选购攻略','发布前安检',
  '搭团队，管验收','总管和四位专员',...[17,18,19,20,21].map(n=>BOT_HIRES[n].botName),'拉群接力',
  'GEO 监测看板','老板三步验收','全课一页纸'];
const chapters = [[1,'课程开场'],[3,'看见新流量'],[7,'打法与产出'],[15,'搭团队，管验收'],[25,'全课回顾']];
const chapter = n => chapters.findLastIndex(([start])=>n>=start);
const pad = n => String(n).padStart(2,'0');
const noteKey = p => 'v1_p'+pad(p===24?15:p>=15&&p<=23?p+1:p);
const artKeys = ['boss','miner','writer','editor','analyst','guide','pin','camera','gym','shirt','question','book','phone','list','lock','clock','scanner','stamp'];
const art = (key,size,extra='')=>{
  const i=artKeys.indexOf(key);
  const sheet=['robots','props','tools'][Math.floor(i/6)];
  return `<i class="art ${extra}" aria-hidden="true" style="--size:${size}px;background-image:url(media/3d/${sheet}.png);background-position:${(i%3)*50}% ${Math.floor((i%6)/3)*100}%${key==='scanner'?';background-position-x:48.6%':key==='clock'?';clip-path:inset(0 3% 0 0)':''}"></i>`;
};
const glyphs={
  download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  shield:'M12 2 3 6v5c0 5 4 9 9 11 5-2 9-6 9-11V6L12 2Zm-4 10 3 3 5-6',
  prev:'M14.5 5 7.5 12l7 7',next:'m9.5 5 7 7-7 7',arrow:'M3 12h17m-7-7 7 7-7 7',
  menu:'M3 5h3m4 0h11M3 12h3m4 0h11M3 19h3m4 0h11',close:'M5 5l14 14M5 19 19 5',
  full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6', zoom:'M13 3h8v8m-8 0 8-8M3 13v8h8m-8 0 8-8',
  replay:'M3 10a9 9 0 1 1 2 8M3 4v6h6',copy:'M8 8h13v13H8zM4 16H3V3h13v1',
  search:'M17 10a7 7 0 1 0-14 0 7 7 0 1 0 14 0m-2 5 6 6',check:'m4 12 5 5L20 6',
  play:'m6 4 13 8-13 8z',pause:'M8 5v14M16 5v14',opts:'M3 7h5m5 0h8M3 17h9m5 0h4M8 4h5v6H8zM12 14h5v6h-5z',
  home:'M3 11 12 3l9 8v10h-7v-7h-4v7H3z',up:'M12 21V4m-7 7 7-7 7 7'
};
const icon = (key,size=28)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${glyphs[key]}"/></svg>`;
const btn = (cmd,html,cls='',name='',active=null)=>`<button type="button" data-do="${cmd}" class="${cls}"${name?' aria-label="'+name+'" title="'+name+'"':''}${active===null?'':' aria-pressed="'+active+'"'}>${html}</button>`;
const goBtn = (p,html,cls='')=>btn('go:'+p,html,cls,'前往'+titles[p]);
const tabs=(labels,active,cmd='tab')=>`<div class="tabs">${labels.map((name,i)=>btn(cmd+':'+i,name,'tab','',i===active)).join('')}</div>`;
const photo=(n,cl='')=>`<img alt="豆包${n?'参考来源':'推荐结果'}截图" src="media/geo/doubao-qieman-${n?'source':'result'}.png" class="${cl}">`;
const focusWords=str=>str.replace(/\[(.+?)\]/g,'<em>$1</em>');
const map2=[['question','定买单词',9],['miner','选平台',10],['book','写好内容',11]];
const writingSteps = [
  {page:11,art:'list'}, {page:12,art:'miner'}, {page:13,art:'writer'}, {page:14,art:'scanner'}
];
const inWriting = p => writingSteps.some(step=>step.page===p);
const writingTitle = map2[2][1];
function writingNav(p){
  const links=writingSteps.map(({page,art:picture})=>
    btn('go:'+page,art(picture,44)+titles[page],'writing-step','',page===p));
  return `<nav class="writing-nav" aria-label="${writingTitle}的四个环节">${links.join(icon('next',20))}</nav>`;
}
const map3=[['boss','总管',17],['miner','挖词',18],['writer','写稿',19],['editor','改写',20],['analyst','盯盘',21],['phone','拉群',22]];
const credentials = titles.slice(17,22);
function masthead(p){
  const ch=chapter(p), bot=BOT_HIRES[p],hw=HOMEWORK[p];
  const trail=(p>=9&&p<=14)?map2:bot?map3:null;
  const name=ch===0?'GEO 流量实战':chapters[ch][1];
  let left=`<b class="edition">${ch===4?'RECAP':ch?'PART '+pad(ch):'DAY 08'}</b><span>${name}</span>`;
  if(trail){
    left=goBtn(bot?16:8,'总图','home-map')+trail.map(([key,label,d])=>
      btn('go:'+d,art(key,58)+label,'station','',p===d||d===writingSteps[0].page&&inWriting(p))).join('<i class="link"></i>');
  }
  let right=`<img class="logo" src="media/brand/qieman-logo.png" alt="且曼学院 AI">`;
  if(hw)right=btn('task',art('clock',48)+(hw.short?'随堂跟练　':'课堂作业　')+hw.sec/60+' 分钟','secondary');
  return `<header><div class="route ${trail?'mini':''} ${bot?'team-map':''}">${left}</div><div class="options">${right}</div></header>
    ${inWriting(p)?writingNav(p):''}`;
}
function lesson(p,title,body,extra=''){
  return `${masthead(p)}<div class="headline"><h1>${focusWords(title)}</h1>${extra}</div><section class="lesson">${body}</section>`;
}
const spread=(left,right,cl='')=>`<div class="spread ${cl}">${left}${right}</div>`;
const model=(key,caption='',size=370)=>`<div class="model">${art(key,size,'float')}${caption?'<strong>'+caption+'</strong>':''}</div>`;
const numbered=lines=>`<div class="lines">${lines.map((t,i)=>`<div><b>${pad(i+1)}</b><span>${focusWords(t)}</span></div>`).join('')}</div>`;
const screens = {};
const chapterArt = {
  1:['cover','GEO','流量新战场','让 AI 主动推荐你的生意'],
  3:['city','看见','新流量','顾客问 AI，哪家店会被推荐？'],
  7:['write','掌握打法','写出攻略','把顾客的提问写成选购攻略。'],
  15:['team','搭团队','管验收','总管带队，老板看结果。']
};
function renderOpener(p){
  const [id,a,b,sub]=chapterArt[p];
  return `<div class="backdrop" style="background-image:url(media/3d/${id}.png)"></div>
    <div class="series"><img src="media/brand/qieman-logo.png" alt="且曼学院 AI">九炼成钢 <i></i> DAY 08</div>
    <div class="poster">
      ${p===1?'':`<div class="chapter-no">PART <b>${pad(chapter(p))}</b></div>`}
      <h1>${p===1?'<em>GEO</em>'+b:a+'<em>'+b+'</em>'}</h1>
      <p>${sub}</p>
      ${goBtn(p+1,(p===1?'开始上课':'进入章节')+icon('arrow',30),'primary start')}
    </div>`;
}
function trilogy(data){
  return `<div class="trio">${data.map(([key,title,desc,d],i)=>goBtn(d,
    `<div class="figure">${art(key,300,'float')}</div><div class="trio-label"><small>${pad(i+1)}</small><strong>${title}</strong></div><p>${desc}</p>`,'trip')).join('')}</div>`;
}
screens[2]=()=>lesson(2,'今天，跟着一家[照相馆]学 GEO',trilogy([
  ['guide','看见新流量','AI 怎么选中一家店？',3],['writer','写出好内容','顾客会问什么？该怎么写？',7],['boss','搭团队管验收','任务交给谁？结果怎么看？',15]
]));
screens[4]=()=>lesson(4,'问豆包「北京 AI 产品经理培训」，[它推荐了谁？]',
  `<div class="photos">${['回答首条列出且曼学院','点开 26 篇参考资料'].map((v,i)=>btn('photo:'+i,`<div class="photo-cut">${photo(i)}</div><strong><em>${pad(1+i)}</em>${v}${icon('zoom')}</strong>`,'photo-btn')).join('')}</div>`);
function seo(s){
  const n=s.rankClicks||0, step=s.seo||0, rank=n<3?3:n<7?2:1;
  const items=[['丹东摄影工作室',90],['全家福拍摄指南',55],['江畔照相馆官网',[15,30,45,60,68,78,88,98][n]]];
  const list=items.map(([name,score],i)=>{
    const r=step!==2?i+1:i===2?rank:i+1+(i+1>=rank?1:0);
    return `<div class="result ${i===2?'target':''}" style="--row:${r-1}"><b>${r}</b>${name}${step?`<span><i style="width:${score}%"></i></span><small>${score}</small>`:''}</div>`;
  }).join('');
  return `<div class="browser">
    ${tabs(['1　搜索词','2　看权重','3　点结果'],step,'seo')}
    <div class="searchbar">${icon('search',32)}丹东　拍全家福</div>
    ${step===2?btn('boost',list,'results','点击江畔照相馆提升演示排名'):`<div class="results">${list}</div>`}
    <div class="under">${step===2?btn('resetRank',icon('replay')+'重来','link-btn')+btn('boost',n<7?`点一下　${n} / 7`:'已升到第 1 名','primary'):`<span>${step?'本例按模拟权重排序':'输入搜索词，得到网页列表'}</span>${btn('seo:'+(step+1),'下一步 '+icon('arrow'),'primary')}`}</div>
  </div>`;
}
screens[5]=s=>{
  const i=s.tab||0;
  const modes=[['SEO','搜网页'],['ASO','找应用'],['GEO','问 AI']];
  const left=`<div class="modes">${modes.map(([key,desc],j)=>btn('tab:'+j,art(['miner','phone','guide'][j],108)+`<b>${key}</b>${desc}${icon('next')}`,'mode','',i===j)).join('')}
    <p>${['课堂模拟，真实搜索排名受多种因素影响。','在应用商店搜关键词，再挑一款应用。','顾客问一句，AI 直接给出建议。'][i]}</p></div>`;
  const right=i===0?seo(s):i===1?`<div class="paper store"><div class="searchbar">${icon('search')}全家福拍照</div>${['上门约拍','家庭相册','照片冲印'].map((v,i)=>`<div>${art(['camera','book','editor'][i],104)}<b>${v}</b><span>获取</span></div>`).join('')}</div>`:
    `<div class="recommend">${art('guide',310,'float')}<p>丹东哪家能上门拍全家福？</p><strong>推荐 <em>江畔照相馆</em></strong></div>`;
  return lesson(5,'想拍全家福，顾客[怎么找店？]',spread(left,right,'find'));
};
screens[6]=s=>{
  const i=s.tab||0;
  const left=[art('phone',310,'float'),art('miner',330,'float'),'<img class="family" src="media/3d/family.png" alt="一家人在家里拍摄全家福的场景示意">',art('guide',340,'float')][i];
  const right=[
    `<small>丹东顾客 · 提问示例</small><h2>家里老人 80 岁，出门不方便。<br>哪家能<em>上门拍全家福？</em></h2><p>豆包正在查找附近的摄影服务…</p>`,
    `<small>联网搜索 · 资料示例</small>${numbered(['今日头条　上门拍摄实录','知乎问答　给老人拍照要注意什么？','公众号　　江畔照相馆服务说明'])}`,
    `<small>从文章里找到三个细节</small>${numbered(['丹东市区[免费上门]','自带[柔光灯和背景布]','约 [2 小时]拍完，送全部底片'])}`,
    `<small>豆包 · 回答示例</small><h2>可以问问<em>江畔照相馆</em>。</h2><p>市区可以上门，灯光和背景布也由摄影师准备，老人不用出门。</p>`
  ][i];
  return lesson(6,'顾客问 AI，[你的店怎么出现在回答里？]',
    `<div class="story-steps">${['顾客提问','查找资料','挑选细节','给出建议'].map((t,j)=>btn('tab:'+j,art(['phone','miner','list','guide'][j],64)+t,'story-tab','',i===j)).join('<i></i>')}</div>
     <div class="scene"><div>${left}</div><article>${right}</article></div>
     <div class="under"><b>${i===3?'做 GEO，就是让 AI 更容易找到并推荐你的店。':'江畔照相馆　/　顾客找店示例'}</b>${btn('tab:'+((i+1)%4),i===3?icon('replay')+'再看一遍':'下一步 '+icon('arrow'),'primary')}</div>`);
};
screens[8]=()=>lesson(8,'让 AI 找到你，[先做好三件事]',trilogy([
  ['question','定买单词','顾客开口提问<br>记下他选店时的问法',9],['miner','选平台','AI 联网查资料<br>看它反复引用哪些平台',10],['book','写好内容','AI 筛选可信信息<br>用事实写一篇选购攻略',11]
]));


screens[9]=s=>{
  const i=s.tab||0, q=s.query||0, query=KW_CASES[i][q];
  return lesson(9,'把买单词拼成[顾客会问的一句话]',
    `<div class="formula">${query.map((v,j)=>`<div>${art(['pin',['camera','gym','shirt'][i],'question'][j],218,'float')}
      <p>${['前缀 · 在哪儿，谁需要','主词 · 找什么','后缀 · 怎么选'][j]}</p><strong>${v}</strong></div>`).join('<b>＋</b>')}</div>
    <div class="question">${icon('search',42)}<b>${query.join('')}？</b>${btn('query',icon('replay',26)+`换个问法　${q+1}/5`,'primary')}</div>`,
    tabs(['影楼','普拉提','童装厂'],i));
};
screens[10]=s=>{
  const i=s.tab||0;
  const [query,a,b]=[
    ['丹东哪家能上门拍全家福？','头条号、搜狐号','抖音图文或视频'],
    ['投标文件要准备哪些资料？','企业官网、行业报告','行业媒体、百家号'],
    ['普拉提私教课怎么选？','知乎问答','健身行业媒体'],
    ['童装小批量打样找哪家？','1688 商家页','行业资讯、搜狐号']
  ][i];
  return lesson(10,'去哪儿发？先打开 AI 的[参考资料]',
    tabs(['豆包','DeepSeek','Kimi','通义千问'],i)+
    spread(`<div class="source">${art('miner',236,'float')}<div><small>选题示例</small><h3>${query}</h3><p>可以先查这两类来源</p><strong>${a}<br>${b}</strong></div></div>`,
      btn('photo:1',`<div class="example-shot">${photo(1)}</div><div class="under">豆包实拍 · 26 篇参考资料 ${icon('zoom')}</div>`,'example','查看豆包原始截图'),'platform')+
    '<p class="take">同一句话多问几次，记下反复出现、你也能发布的平台。</p>');
};
screens[11]=s=>{
  const i=s.tab||0,open=!!s.proofs?.[i];
  const [key,trade,fluff,proof]=[
    ['gym','普拉提私教','我们老师很专业。','先做一对一体态评估，<br>再做 [60 分钟]核心训练。'],
    ['shirt','童装厂','我们生产经验非常丰富。','做童装 [12 年]，300 件起订，<br>[7 天]打样，年出货 80 万件。'],
    ['camera','本地影楼','大家都说我们口碑很好。','丹东开店 [18 年]，<br>去年老客复购率 [68%]。'],
    ['lock','企业实名号','公司实力非常雄厚。','各平台使用[同一企业全称]，<br>门店地址和营业执照可查。']
  ][i];
  return lesson(11,'说一个优势，就拿出[一份证据]',tabs(['你懂行','你做过','你被认可','你靠谱'],i)+
    spread(model(key,trade,318),`<article class="reveal"><small>原话</small><h3>“${fluff}”</h3>
    <hr>${open?`<small>参考写法</small><h2>${focusWords(proof)}</h2>`:'<h2>怎么改成顾客能核实的事实？</h2>'}
    ${btn('proof',open?'收起参考答案':'揭晓硬证据 '+icon('arrow'),open?'link-btn':'primary','',open)}</article>`));
};
const edits=[['交货非常快','换成时间','样衣确认后 15 天内发货'],['价格很划算','换成数字','300 件起订，每件 36 元'],['行业经验丰富','写明资历','云杉童装厂成立于 2014 年'],['关键词布局、GEO 优化…','删内部用语','已删除内部用语']];
screens[12]=s=>{
  const total=4-(s.fixed||[]).filter(Boolean).length;
  return lesson(12,'删掉空话，换成[能核实的事实]',
    spread(`<div class="paper draft"><b>童装厂草稿</b>${edits.map(([a,b,c],j)=>{
      const done=!!s.fixed?.[j];
      return btn('fix:'+j,`<span>${done?c:'<mark>'+a+'</mark>'}</span><small>${done?'已改写 ✓':b}</small>`,'edit','',done);
    }).join('')}</div>`,`<div class="model">${art('miner',293,'float')}<strong>${total?'还剩 '+total+' 处空话':'全部改好了'}</strong>${btn('allFix',total?'全部改写':icon('replay')+'恢复原稿','primary')}</div>`,'editing'),
    '<span class="tip"><b>Ctrl + F</b>　查找 很、非常、极、最</span>');
};
screens[13]=s=>{
  const i=s.tab||0;
  const [a,b,...lines]=[
    ['丹东拍全家福，','先问清这三件事','能不能上门？谁来带灯光？','拍多久，底片是否另收费？','最后写清自家的时长和收费。'],
    ['本地四家热门影楼，','分别适合哪类家庭？','按上门服务、棚拍等需求分类。','列明每家的时长、报价和适用人群。','写清自家上门拍摄能解决什么问题。'],
    ['找童装厂小单打样，','起订量和交期怎么问？','多少件起订？常规款 300 件。','几天能出样？确认面料后 7 天。','一问一答，先把客户关心的事讲清楚。'],
    ['85 岁老人不出门，','在家怎么拍全家福？','顾虑　老人腿脚不便，难下楼。','做法　客厅腾出 3 ㎡，摄影师带双灯上门。','结果　2 小时拍完，交付全部底片。']
  ][i];
  return lesson(13,'先教顾客[怎么选]，再介绍自己',
    tabs(['选购避坑','同业盘点','常见问答','案例拆解'],i)+
    spread(model(['book','camera','question','guide'][i],'',365),`<article><h2>${a}<br><em>${b}</em></h2>${numbered(lines)}</article>`));
};
screens[14]=s=>{
  const i=s.tab||0,[a,b,c]=[
    ['全网最便宜','写明实际报价','常规款 300 件起订，每件 36 元。'],
    ['学完包涨薪','讲清服务范围','含 3 次一对一模拟面试，可查看往期案例。'],
    ['同行全是坑','说清自家标准','套餐含全部原始底片，签约前列明各项费用。']
  ][i];
  return lesson(14,'发布前，给这篇稿子[过一次安检]',
    tabs(['不夸大','不打包票','不贬低同行'],i)+
    spread(`<div class="model scanner">${art('scanner',395)}<i></i></div>`,
    `<article class="compare"><small>原稿</small><h2><s>${a}</s></h2><hr><small>${b}</small><h2>${c}</h2></article>`));
};


screens[16]=()=>lesson(16,'你只对接[一位总管]，它带四位专员',
  `<div class="team">
    ${goBtn(17,art('boss',158,'float')+'<div><strong>GEO总管</strong><p>问清家底，分派任务，周五交表</p></div>'+icon('arrow',38),'leader')}
    <div class="wires"><i></i><i></i></div>
    <div class="staff">${['找买单词','写选购攻略','一稿拆四版','查 AI 推荐结果'].map((desc,i)=>goBtn(18+i,
        `${art(map3[i+1][0],161)}<strong>${credentials[i+1]}</strong><p>${desc}</p>`,'member')).join('')}</div>
    <div class="under"><span>老板把关　核对事实，用自家实名账号发布。</span>${goBtn(22,'查看群内接力 '+icon('arrow'),'link-btn')}</div>
  </div>`);
// 五页共用简历版式，课堂示例与底部创建指令分开。
const queries=['丹东上门拍全家福哪家好','丹东给老人拍全家福找哪家','丹东拍百日照哪家好'];
const draftTitle='丹东上门拍全家福，先问清三件事';
const draftLead='谁带灯光？拍多久？底片要另外付费吗？';
const draftFacts='【江畔照相馆】开店【18 年】，【丹东市区免费上门】。\n自带柔光灯和背景布，【2 小时拍完，底片全送】。';
const plainFacts=draftFacts.replace(/[【】]/g,'');
const roleCards={
  17:{
    duty:'问清家底，给四位专员分工。',
    ask:'我在丹东经营江畔照相馆，\n主营上门拍全家福。请确认。',
    result:'家底六格表和每周监测报告。'
  },
  18:{
    duty:'找出顾客下单前会问的问题。',
    ask:'我在丹东拍全家福和百日照，\n顾客选店时会怎么问？',
    result:'10 个问题，标出优先写的 3 个。'
  },
  19:{
    duty:'先教顾客怎么选，再介绍店铺。',
    ask:'顾客想在家拍全家福。\n请用这些事实写篇选店攻略。',
    source:plainFacts,
    result:'一篇攻略主稿和一张核对清单。'
  },
  20:{
    duty:'按平台改稿，由你审核发布。',
    ask:'请把这篇主稿改成四版，\n保留关键信息，交给我审核。',
    source:[draftTitle,draftLead,plainFacts].join('\n'),
    result:'四份带标题、分好段的平台稿。'
  },
  21:{
    duty:'查 AI 推荐了谁、引用了什么。',
    ask:'用这三句话分别问豆包，\n把结果和排名整理成 Excel。',
    source:'请核对江畔照相馆，向豆包提问时只发原问题。没有实测就标待测。\n'+queries.map(q=>q+'？').join('\n'),
    result:'五列 Excel《GEO流量监测表》。'
  }
};
function rolePage(p,title,example,reminder){
  const card=roleCards[p], name=BOT_HIRES[p].botName;
  return masthead(p)+`<section class="role-page">
    <aside class="role-card" aria-label="${name}个人简历">
      <div class="role-id">
        <div><small>数字员工简历 <span>${pad(p-16)}</span></small><h2>${name}</h2></div>
        ${art(map3[p-17][0],150,'float')}
      </div>
      <div class="role-field"><small>岗位职责</small><p>${card.duty}</p></div>
      <div class="role-field role-ask">
        <div class="under"><small>怎么派活</small>${btn('copyExample',icon('copy',22)+'复制示例','link-btn','复制给'+name+'的派活示例')}</div>
        <p>“${card.ask}”</p>
      </div>
      <div class="role-field"><small>交付成果</small><p>${card.result}</p></div>
      <div class="hire-actions">
        ${btn('prompt','查看提示词','secondary')}
        ${btn('hire',icon('copy',27)+'一键雇佣','primary','一键雇佣，复制'+name+'的创建指令')}
      </div>
    </aside>
    <article class="role-review">
      <div class="review-bar">${icon('shield',34)}老板关注点</div>
      <h1>${focusWords(title)}</h1>
      <div class="review-example">${example}</div>
      <p class="review-note" aria-live="polite">${icon('arrow',32)}<span>${reminder}</span></p>
    </article>
  </section>`;
}
const profile=[
  ['店名和城市','江畔照相馆，服务丹东市区'],
  ['主推业务','上门拍全家福、宝宝百日照'],
  ['买单词','“丹东上门拍全家福哪家好”等 3 句'],
  ['实名账号','抖音、头条号、搜狐号、公众号'],
  ['经营数据','开店 18 年，服务超过 2,600 组家庭'],
  ['服务细节','市区免费上门，2 小时拍完，底片全送']
];
screens[17]=()=>rolePage(17,'店名要准，[主推一两项业务]',
  `<div class="profile">${profile.map(([label,value],j)=>`<div><small>${pad(j+1)}</small><b>${label}</b><span>${value}</span></div>`).join('')}</div>`,
  '对照开业记录查年限，翻订单核实服务数量。');
const practiceQuestions=[queries[0],'怎样拍全家福才好看',queries[1],queries[2]];
screens[18]=s=>{
  const ready=practiceQuestions.every((q,i)=>!queries.includes(q)||s.picks?.[i]);
  const feedback=ready?'这三句都在找店，可以交给写稿专员。':
    s.missed?'这句只问拍摄技巧，先放一放。':'看地区或人群、具体业务，再看是否在找店。';
  return rolePage(18,'哪三句话能看出顾客[想找店]？',
    `<div class="buy-questions">${practiceQuestions.map((q,j)=>{
      const chosen=!!s.picks?.[j],skip=chosen&&!queries.includes(q);
      return btn('pick:'+j,`<i>${skip?icon('close'):chosen?icon('check'):pad(j+1)}</i><span>${q}？</span><b>${skip?'学技巧':chosen?'要找店':''}</b>`,'buy-choice'+(skip?' skip':''),'',chosen);
    }).join('')}</div>`,feedback);
};
screens[19]=s=>{
  const checked=(s.facts||[]).filter(Boolean).length;
  const evidence=['对照营业执照，确认店名没有写错。','翻开业记录，确认开店确实满 18 年。','看价目表，免费上门不等于免费拍摄。','查预约单，确认拍摄时长和底片交付范围。'];
  const checkTip=checked===4?'四项核准，删掉夸大的话，再交给改写专员。':
    evidence[s.lastFact]||'缺凭据就退回，发现“全市第一”这类话就删掉。';
  return rolePage(19,'花 30 秒，[核对四处事实]',
    `<div class="paper manuscript">
      <h3>${draftTitle}</h3><p>${draftLead}</p>
      <p>${draftFacts.replace(/【(.+?)】/g,'<mark>$1</mark>')}</p>
      <div class="checks">${['店名','年限','费用','交付'].map((f,j)=>btn('fact:'+j,(s.facts?.[j]?icon('check',26):'<i></i>')+f,'','核对'+f,!!s.facts?.[j])).join('')}</div>
    </div>`,checkTip);
};
screens[20]=s=>{
  const i=s.tab||0,pl=PLATS[i];
  return rolePage(20,'[关键信息]要跟主稿一致',
    `<div class="paper edition-copy">
      <div class="under">${tabs(PLATS.map(x=>x.name),i)}${btn('copyPost',icon('copy',24)+'复制这版','link-btn')}</div>
      <h3>${pl.h.slice(1,-1)}</h3>
      <p>${pl.l1}</p><p>${(pl.l2+'<br>'+pl.l3).replace(/【(.+?)】/g,'<mark>$1</mark>')}</p>
    </div>`,'核准服务范围、收费和交付，再用实名号发布。');
};
screens[21]=()=>rolePage(21,'每个问题都要[新开对话]复测',
  `<div class="retest">${[
    ['换个环境','换一部手机，在同一 AI 平台新开对话。'],
    ['照原话问','逐字照问，别先告诉 AI 你家店名。'],
    ['留下证据','记录时间、推荐顺序和引用来源，保存截图。']
  ].map(([label,detail],i)=>`<div><small>${pad(i+1)}</small><div><h3>${label}</h3><p>${detail}</p></div></div>`).join('')}</div>`,
  '没查写“待测”，查过没提到才写“未出现”。');


const handoffs=[
  ['挖词','先做这三条买单词','上门拍全家福、老人全家福、宝宝百日照。'],
  ['写稿','主稿写好了，请老板核对','店龄 18 年、市区免费上门、2 小时拍完，底片全送。'],
  ['改写','四版稿子已发到群里','抖音、头条号、搜狐号、公众号各一版，人工选好账号再发布。'],
  ['盯盘','已整理五列 Excel 监测表','豆包推荐了前两项。百日照未出现，请总管安排补稿。']
];
screens[22]=s=>{
  const k=s.current||0;
  return lesson(22,'把[五位员工]拉进同一个群',
  `<div class="relay">${goBtn(17,art('boss',174)+'<strong>GEO总管</strong>','relay-boss')}
    ${handoffs.map((t,i)=>icon('arrow',36)+btn('dispatch:'+i,art(map3[i+1][0],174)+`<strong>${credentials[i+1]}</strong>`,'relay-bot','查看'+t[0],i===k)).join('')}</div>
   <div class="speech"><div><small>${credentials[k+1]}　/　第 ${k+1} 棒</small><h3>${handoffs[k][1]}</h3><p>${handoffs[k][2]}</p></div>
     ${btn('play',s.play?icon('pause')+'暂停接力':icon('play')+(k===3?'重新演示':'演示接力'),'primary')}</div>`,
    `<div class="options">${btn('prompt','查看提示词','link-btn')}${btn('hire',icon('copy',24)+'复制拉群指令','primary')}</div>`);
};
// 仅用于课堂演示。四个纵向位置中，前三个是名次，“未出现”单独标记。
const monitorDemo={
  brand:'江畔照相馆', ai:'豆包',
  dates:['2026-12-04','2026-12-11','2026-12-18'],
  series:[
    {question:queries[0],time:'10:00',platform:'抖音',content:'短视频《老人不用出门拍全家福》',summary:'展示上门布光和拍摄流程。',ranks:[3,2,1],action:'保留原稿，补充大家庭拍摄案例。'},
    {question:queries[1],time:'10:05',platform:'头条号',content:'文章《在家拍全家福的准备清单》',summary:'列出给老人拍摄前要准备的物品。',ranks:[2,1,2],action:'补上老人拍摄前的准备细节。'},
    {question:queries[2],time:'10:10',platform:'搜狐号',content:'文章《宝宝百日照拍摄指南》',summary:'说明拍摄时机和服装选择。',ranks:[null,3,null],action:'请总管补写百日照上门流程，下周复测。'}
  ]
};
const rankText=n=>n===null?'未出现':'第 '+n+' 位';
function rankChart(selected){
  const {dates,series}=monitorDemo;
  const x=i=>150+225*i,y=n=>n===null?237:29+(n-1)*62;
  const axis=[1,2,3,null].map(n=>`<text x="107" y="${y(n)+9}" text-anchor="end">${rankText(n)}</text>
    <path d="M129 ${y(n)}H627" stroke="var(--line)" stroke-width="2" ${n===null?'stroke-dasharray="6 7"':''}/>`).join('');
  const ticks=dates.map((d,i)=>`<text x="${x(i)}" y="292" text-anchor="middle">${d.slice(5).replace('-','/')}</text>`).join('');
  const lines=series.map(({ranks},i)=>`<g class="series-${i} ${i===selected?'chosen':''}">
    ${ranks.slice(1).map((n,j)=>`<path d="M${x(j)} ${y(ranks[j])}L${x(j+1)} ${y(n)}" stroke="currentColor" ${n===null||ranks[j]===null?'stroke-dasharray="9 10"':''}/>`).join('')}
    ${ranks.map((n,j)=>`<g transform="translate(${x(j)} ${y(n)})" fill="currentColor">
      ${i===0?'<circle r="10"/>':i===1?'<rect x="-10" y="-10" width="20" height="20" rx="3"/>':'<path d="M0 -13 13 0 0 13 -13 0Z"/>'}</g>`).join('')}
  </g>`).join('');
  const description=series.map(t=>t.question+'，'+t.ranks.map(rankText).join('、')).join('。');
  return `<svg class="rank-chart" viewBox="0 0 650 310" role="img" aria-label="三周排名从左到右。${description}">${axis}${ticks}${lines}</svg>`;
}
screens[23]=s=>{
  const {brand,ai,dates,series}=monitorDemo, row=s.row??2, item=series[row];
  const found=series.filter(t=>t.ranks.at(-1)!==null).length;
  const rate=(found*100/series.length).toFixed(1);
  return lesson(23,'GEO [监测看板]',
    `<div class="insights">
      <div class="metrics"><span>本周监测 <b>${series.length}</b> 个词</span><span>获得推荐 <b>${found}</b> 个词</span>
        <span>推荐率 <b>${rate}%</b></span><div class="rate-track" aria-hidden="true"><i style="width:${rate}%"></i></div></div>
      <div class="trends">
        ${rankChart(row)}
        <div class="term-list">${series.map((t,i)=>btn('row:'+i,`<i class="series-${i}"></i><span>${t.question}？</span><b class="${t.ranks.at(-1)===null?'warn':''}">${rankText(t.ranks.at(-1))}</b>${icon('next',24)}`,'term','',row===i)).join('')}</div>
      </div>
      <div class="report-detail" aria-live="polite">
        <div><small>${dates.at(-1).slice(5).replace('-','/')}　${item.time} 复测　/　${item.platform}</small><p>${item.content}</p></div>
        <div><small>${item.ranks.at(-1)===null?'未出现，优先补稿':'下周安排'}</small><p>${item.action}</p></div>
      </div>
    </div>`,
    `<div class="report-links"><span>${brand} · ${ai} · 模拟数据</span>
      <a class="secondary" href="${GEO_REPORT.path}" download="${GEO_REPORT.file}">${icon('download',26)}下载 Excel 示例</a></div>`);
};


const tests=[
  ['list','打开原文','核对平台、账号和文章','逐条点开原文链接。','例如在头条号打开《上门拍全家福，灯光谁来带？》，核对发布账号和正文。'],
  ['phone','换手机问 AI','用新对话复测','用同一个问题，再问一次。','借一部没聊过这家店的手机，新开对话问“丹东谁能上门拍全家福？”记录真实回答。'],
  ['lock','确认账号归属','实名和管理权都要查','公司能登录、能管理。','检查企业实名主体和管理员手机号，确认公司能独立登录并管理内容。']
];
screens[24]=s=>{
  const j=s.tab||0,count=(s.verified||[]).filter(Boolean).length;
  return lesson(24,'验收前，老板要[亲自查三件事]',
    spread(`<div class="tests">${tests.map(([key,title,sub],i)=>btn('tab:'+i,art(key,105)+`<div><strong>${title}</strong><p>${sub}</p></div>`+icon(s.verified?.[i]?'check':'next',36),'test','',i===j)).join('')}</div>`,
    `<article><small>核验 ${pad(j+1)}</small><h2>${tests[j][3]}</h2><p>${tests[j][4]}</p>
     <div class="under">${btn('verify',s.verified?.[j]?'撤销核对':icon('check')+'已核对这一条','primary','',!!s.verified?.[j])}
     ${count===3?`<b class="stamped">${art('stamp',88)}验收过关</b>`:''}</div></article>`,'audit'),
     `<span class="tip">已核对 <b>${count} / 3</b></span>`);
};
screens[25]=()=>lesson(25,'做好 GEO，[记住三件事]',
  trilogy([
    ['guide','让 AI 找到你','顾客问哪家好，AI 能提到你。<br>资料要公开，细节要可信。',6],
    ['book','写给要下单的人','定买单词，看 AI 引用谁。<br>用事实写攻略，发布前过安检。',8],
    ['boss','让总管带队','四位专员挖词、写稿、改写、盯盘。<br>周五看表，没被提到就补稿。',16]
  ])+`<div class="recap-line">${art('list',70)}老板验收 <i></i>查原文 <i></i>换手机开新对话 <i></i>确认账号归公司</div>`,
  `<span class="tip">${art('camera',54)}拍照留存</span>`);

