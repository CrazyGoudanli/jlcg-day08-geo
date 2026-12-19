// 九炼成钢 DAY 08 · GEO 流量实战 · 学员实战台交互逻辑
(function () {
  'use strict';

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
  const Sync = window.GEOClassroomSync;
  const Prompts = window.GEOClassroomPrompts;
  const stages = Prompts.HW_STAGES;

  // 复用主课件 3D 渲染精灵图
  const ART_KEYS = [
    'boss', 'miner', 'writer', 'editor', 'analyst', 'guide',
    'pin', 'camera', 'gym', 'shirt', 'question', 'book',
    'phone', 'list', 'lock', 'clock', 'scanner', 'stamp'
  ];
  function art(key, size = 64, extra = '') {
    const i = ART_KEYS.indexOf(key);
    if (i < 0) return '';
    const sheet = ['robots', 'props', 'tools'][Math.floor(i / 6)];
    const x = (i % 3) * 50;
    const y = Math.floor((i % 6) / 3) * 100;
    const tweak = key === 'scanner' ? ';background-position-x:48.6%' : key === 'clock' ? ';clip-path:inset(0 3% 0 0)' : '';
    return `<i class="art ${extra}" aria-hidden="true" style="--size:${size}px;background-image:url(media/3d/${sheet}.png);background-position:${x}% ${y}%${tweak}"></i>`;
  }

  const esc = (t) =>
    String(t == null ? '' : t)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  // 渲染登录页静态 3D 机器人
  $$('[data-art]').forEach((el) => {
    el.innerHTML = art(el.dataset.art, Number(el.dataset.size) || 96, 'float');
  });

  let activeSection = 'hw'; // 'hw' | 'bots' | 'egg'
  let activeHwIdx = 0;      // 0..4
  let showMasterPre = false;
  let modalCopyText = '';
  let toastTimer = null;
  let typingTimer = null;

  // 记录上一次解锁状态，老师现场解锁时主动提示学员
  let prevUnlockedHw = null;
  let prevUnlockedBots = null;
  let prevEggOpen = null;
  let renderedHwSignature = '';

  // 本地草稿缓存（防微信刷新丢失输入中的文字）
  const DRAFT_KEY_PREFIX = 'jlcg_day08_hw_draft_';
  function getLocalDraft(studentKey) {
    try {
      const raw = localStorage.getItem(DRAFT_KEY_PREFIX + studentKey);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }
  function saveLocalDraft(studentKey, hwObj) {
    try {
      localStorage.setItem(DRAFT_KEY_PREFIX + studentKey, JSON.stringify(hwObj));
    } catch (_) {}
  }

  function toast(msg) {
    const el = $('#stu-toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3000);
  }

  async function copyToClipboard(text, okMsg) {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { ok = document.execCommand('copy'); } catch (e) {}
      ta.remove();
    }
    if (ok) {
      toast(okMsg || '已复制到剪贴板');
    } else {
      openPromptModal('请长按或按 Ctrl/⌘+C 复制', text);
    }
    return ok;
  }

  function openPromptModal(title, text) {
    modalCopyText = text;
    $('#modal-title').textContent = title;
    $('#modal-pre').textContent = text;
    $('#stu-modal').hidden = false;
  }

  $('#modal-close').onclick = () => { $('#stu-modal').hidden = true; };
  $('#stu-modal').onclick = (e) => { if (e.target === $('#stu-modal')) $('#stu-modal').hidden = true; };
  $('#modal-copy').onclick = () => copyToClipboard(modalCopyText, '已复制指令全文！');

  // 金色礼花庆祝动效（终极彩蛋开启时触发）
  function fireConfetti() {
    const cvs = $('#egg-confetti');
    if (!cvs) return;
    const ctx = cvs.getContext('2d');
    const W = (cvs.width = window.innerWidth);
    const H = (cvs.height = window.innerHeight);
    const colors = ['#ffca39', '#ffe885', '#ff9f1c', '#ffffff', '#ffd166'];
    const parts = Array.from({ length: 72 }, () => ({
      x: W * (0.2 + Math.random() * 0.6),
      y: H * 0.35,
      vx: (Math.random() - 0.5) * 11,
      vy: -6 - Math.random() * 9,
      size: 5 + Math.random() * 6,
      rot: Math.random() * 6.28,
      vr: (Math.random() - 0.5) * 0.25,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));
    let frame = 0;
    function step() {
      ctx.clearRect(0, 0, W, H);
      parts.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.26;
        p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.restore();
      });
      if (++frame < 115) requestAnimationFrame(step);
      else ctx.clearRect(0, 0, W, H);
    }
    requestAnimationFrame(step);
  }

  // ==================== 获取合并后的当前学员作业数据 ====================
  function getMyRecord() {
    const sess = Sync.getStudentSession();
    if (!sess) return null;
    const snap = Sync.getSnapshot();
    const remote = snap.students[sess.studentKey] || {};
    const draft = getLocalDraft(sess.studentKey);
    const mergedHw = {};
    team.forEach(b => mergedHw[b.id] = remote.hw?.[b.id] || {});
    ['hw1', 'hw2', 'hw3', 'hw4', 'hw5'].forEach((k) => {
      mergedHw[k] = Object.assign({}, (remote.hw && remote.hw[k]) || {}, draft[k] || {});
      // 保留远端已提交时间戳
      if (remote.hw && remote.hw[k] && remote.hw[k].submittedAt && !mergedHw[k].submittedAt) {
        mergedHw[k].submittedAt = remote.hw[k].submittedAt;
      }
    });
    return {
      studentKey: sess.studentKey,
      studentId: sess.studentId,
      name: sess.name,
      brand: sess.brand,
      city: sess.city,
      copiedEgg: Boolean(remote.copiedEgg),
      hw: mergedHw
    };
  }

  function currentStageCode() {
    if (activeSection === 'egg') return 'egg';
    if (activeSection === 'bots') {
      return activeBot < 0 ? 'team' : 'bot:' + (activeBot + 1);
    }
    return 'hw:' + (activeHwIdx + 1);
  }

  function scheduleTypingReport(hwKey, partialData) {
    const sess = Sync.getStudentSession();
    if (!sess) return;
    const draft = getLocalDraft(sess.studentKey);
    draft[hwKey] = Object.assign({}, draft[hwKey] || {}, partialData);
    saveLocalDraft(sess.studentKey, draft);

    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => {
      if (Sync.getStudentSession()?.studentKey !== sess.studentKey) return;
      // 修改已提交的内容时只同步正在填写的状态，保留老师收到的上一版。
      const sent = Sync.getSnapshot().students[sess.studentKey]?.hw?.[hwKey]?.submittedAt;
      Sync.reportStudentProgress({
        currentStage: currentStageCode(),
        activeAction: 'typing',
        hw: sent ? {} : { [hwKey]: draft[hwKey] }
      });
    }, 550);
  }

  // ==================== 登录与资料修改 ====================
  function populateAuthFormFromSession() {
    const sess = Sync.getStudentSession();
    const passInp = $('#inp-pass');
    if (!sess) {
      if (passInp) {
        passInp.required = true;
        passInp.placeholder = '请输入老师公布的学员密码';
      }
      return;
    }
    $('#inp-sid').value = sess.studentId || '';
    $('#inp-name').value = sess.name || '';
    $('#inp-brand').value = sess.brand || '';
    $('#inp-city').value = sess.city || '';
    if (passInp) {
      passInp.value = '';
      passInp.required = false;
      passInp.placeholder = '已验证，修改资料无需重复输入';
    }
  }

  $('#btn-fill-demo').onclick = () => {
    $('#inp-sid').value = '08';
    $('#inp-name').value = '李馆长';
    $('#inp-brand').value = '江畔照相馆';
    $('#inp-city').value = '丹东市区';
  };

  $('#auth-form').onsubmit = async (e) => {
    e.preventDefault();
    const errEl = $('#auth-err');
    errEl.hidden = true;
    try {
      await Sync.loginStudent({
        studentId: $('#inp-sid').value,
        name: $('#inp-name').value,
        brand: $('#inp-brand').value,
        city: $('#inp-city').value,
        passcode: $('#inp-pass') ? $('#inp-pass').value : ''
      });
      enterWorkspace();
    } catch (err) {
      errEl.textContent = err.message || '请填写完整信息';
      errEl.hidden = false;
    }
  };

  function openEditProfile() {
    clearTimeout(typingTimer);
    populateAuthFormFromSession();
    $('#app-view').hidden = true;
    $('#auth-view').hidden = false;
  }
  $('#btn-switch-user').onclick = openEditProfile;
  $('#btn-edit-profile').onclick = openEditProfile;

  function enterWorkspace() {
    const sess = Sync.getStudentSession();
    if (!sess) {
      $('#auth-view').hidden = false;
      $('#app-view').hidden = true;
      return;
    }
    $('#auth-view').hidden = true;
    $('#app-view').hidden = false;
    activeBot = -1;
    activeHwIdx = 0;
    // 从 AI 工作台返回时，手机浏览器可能已经重载网页。
    try {
      const step = Number(sessionStorage.getItem('geo_hw_step_' + sess.studentKey));
      if (stages[step]) activeHwIdx = step;
      const last = sessionStorage.getItem('geo_team_step_' + sess.studentKey);
      if (last !== null && team[Number(last)]) activeBot = Number(last);
    } catch (_) {}
    $('#me-title').textContent = `#${sess.studentId} · ${sess.name}`;
    $('#me-brand').textContent = `${sess.brand} · ${sess.city}`;
    renderedHwSignature = '';
    if (activeBot >= 0) {
      $('[data-section=bots]').click();
      return;
    }
    renderAll(true);
    Sync.reportStudentProgress({ currentStage: currentStageCode(), activeAction: 'viewing' });
  }

  // 顶部三大模块导航切换
  $$('.nav-tab').forEach((btn) => {
    btn.onclick = () => {
      activeSection = btn.dataset.section;
      if (activeSection !== 'bots') {
        try { sessionStorage.removeItem('geo_team_step_' + Sync.getStudentSession().studentKey); } catch (_) {}
      }
      window.scrollTo(0,0);
      $$('.nav-tab').forEach((b) => b.classList.toggle('active', b === btn));
      $('#sec-hw').hidden = activeSection !== 'hw';
      $('#sec-bots').hidden = activeSection !== 'bots';
      $('#sec-egg').hidden = activeSection !== 'egg';
      renderedHwSignature = '';
      renderAll(true);
      Sync.reportStudentProgress({ currentStage: currentStageCode(), activeAction: 'viewing' });
    };
  });

  $('#btn-jump-egg').onclick = () => {
    const eggTab = $('#tab-egg-btn');
    if (eggTab) eggTab.click();
  };

  // ==================== 渲染 5 关随堂小作业 ====================
  function renderHwStepper(snap, me) {
    const unlocked = snap.room.unlockedHw || [true, false, false, false, false];
    $('#hw-stepper').innerHTML = stages.map((st, idx) => {
      const isOpen = Boolean(unlocked[idx]);
      const isDone = Boolean(me.hw[st.id] && me.hw[st.id].submittedAt);
      const stateTxt = !isOpen ? '🔒 待解锁' : isDone ? '✓ 已提交' : idx === activeHwIdx ? '进行中' : '去填写';
      return `<button type="button" class="step-pill ${idx === activeHwIdx ? 'active' : ''} ${isDone ? 'done' : ''} ${!isOpen ? 'locked' : ''}" data-hw-idx="${idx}">
        ${art(isOpen ? st.art : 'lock', 42)}
        <span class="step-title">${st.title}</span>
        <span class="step-state">${stateTxt}</span>
      </button>`;
    }).join('');

    $$('[data-hw-idx]', $('#hw-stepper')).forEach((b) => {
      b.onclick = () => {
        activeHwIdx = Number(b.dataset.hwIdx) || 0;
        renderedHwSignature = '';
        renderAll(true);
        window.scrollTo(0,0);
        Sync.reportStudentProgress({ currentStage: currentStageCode(), activeAction: 'viewing' });
      };
    });
  }

  const evidenceQuestions = [
    ['你家做这行多久了？','开店 18 年，服务过 2,600 组家庭。','写年限、订单量或服务过的客户数'],
    ['顾客要付哪些费用？','丹东市区免收上门费。','写清收费项目、金额或免费范围'],
    ['你具体怎么提供服务？','摄影师带两盏柔光灯和背景布上门。','写设备、材料或服务步骤'],
    ['顾客最后能拿到什么？','拍摄用时 2 小时，底片全部交付。','写交付时间、数量或包含的项目']
  ];
  function evidenceCard(i, fact='', source='') {
    const [title,example,hint] = evidenceQuestions[i] || ['还有什么值得告诉顾客？','','每行写一件能核实的事'];
    const id = i ? 'hw3-fact-'+i : 'hw3-stats';
    const choices = Prompts.HW_STAGES[2].sourceOptions;
    return `<div class="sub-card evidence-card">
      <label for="${id}"><b>${String(i+1).padStart(2,'0')}</b> ${title}</label>
      ${example?`<p>比如，${example}</p>`:''}
      <textarea id="${id}" class="${i?'hw3-fact':'hw3-stats'}" rows="2" placeholder="${hint}">${esc(fact)}</textarea>
      <label class="evidence-source">从哪儿查？
        <select aria-label="第 ${i+1} 项出处">
          <option value="">选择出处（选填）</option>
          ${[...new Set([...choices,source])].filter(Boolean).map(src=>`<option${source===src?' selected':''}>${esc(src)}</option>`).join('')}
        </select>
      </label>
    </div>`;
  }
  function evidenceForm(me,data) {
    const {questions,targetQuestion} = Prompts.buildSixGridProfile(me);
    const fields = [{fact:data.stats,source:data.statsSource},...(data.facts||[])];
    return `<div class="hw-form" id="form-hw3">
      <label class="field"><span>这次想回答顾客的哪个问题？</span>
        ${questions.length?`<select id="hw3-pick" aria-label="第一关的顾客问题">
          ${[...new Set([...questions,targetQuestion])].map(q=>`<option${q===targetQuestion?' selected':''}>${esc(q)}</option>`).join('')}
          <option value="">换一个问题，自己填</option>
        </select>`:''}
        <input type="text" id="hw3-question" value="${esc(targetQuestion)}" ${questions.length?'hidden':''} placeholder="例如，丹东哪家能上门拍全家福？">
      </label>
      <div id="evidence-list">${Array.from({length:Math.max(4,fields.length)},(_,i)=>evidenceCard(i,fields[i]?.fact,fields[i]?.source)).join('')}</div>
      <button type="button" class="ghost-sm" id="add-fact">＋ 再写一条</button>
    </div>`;
  }

  const fluffPattern = /性价比(?:很|非常)?高|实力雄厚|经验丰富|口碑好|特别周到|一流|顶级|极其|非常|特别|很|最(?!近|初|早|晚|后|少|多|迟|快可)/g;
  function reviewForm(me,data,nextUnlocked) {
    const rows = Prompts.reviewEvidence(me.hw);
    const legacy = !Array.isArray(data.reviews) && data.afterFact;
    return `<div class="hw-form" id="form-hw4">
      ${legacy?`<p class="q-preview">上次的改写 · ${esc(legacy)}</p>`:''}
      <div class="review-tools">
        <button type="button" id="btn-prev-hw" class="ghost-sm">← 第 3 关</button>
        ${rows.length?'<button type="button" id="keep-all" class="ghost-sm">全部确认无空话</button>':''}
      </div>
      ${rows.length?'':'<p class="q-preview">还没有原句。回到第 3 关「拿出证据」，写一句并提交，原话就会出现在这里。</p>'}
      ${rows.map((r,i)=>`<section class="sub-card sentence" data-mode="${r.mode}">
        <div class="sub-card-head"><span>原句 ${String(i+1).padStart(2,'0')}</span><small>${esc(r.source)}</small></div>
        <p class="original">${esc(r.original).replace(fluffPattern,'<mark>$&</mark>')}</p>
        <div class="sentence-actions">
          <button type="button" class="chip" data-decision="edit">迭代</button>
          <button type="button" class="chip" data-decision="keep">我确认无空话</button>
        </div>
        <div class="final-line">
          <label for="result-${i}">改写后</label>
          <textarea rows="2" id="result-${i}">${esc(r.result)}</textarea>
          <p class="edit-hint"></p>
        </div>
        <p class="review-error" hidden></p>
      </section>`).join('')}
      <div class="review-submit" role="group" aria-label="第 4 关提交">
        <div aria-live="polite"><strong id="review-count"></strong><small id="review-status"></small></div>
        <button type="button" id="btn-submit-hw" class="btn-gold">提交第 4 关</button>
        ${nextUnlocked?'<button type="button" id="btn-next-hw" class="btn-gold" hidden>进入第 5 关 →</button>':''}
      </div>
    </div>`;
  }

  function articleForm(data) {
    const types = Prompts.ARTICLE_TYPES;
    const selected = data.articleType ?? (data.draft || data.criteria ? 'guide' : '');
    return `<div class="hw-form" id="form-hw5">
      <div class="article-types" role="group" aria-label="文章类型">
        ${types.map(t=>`<button type="button" data-article="${t.id}" aria-pressed="${selected===t.id}">
          <b>${t.name}</b><span>${t.hint}</span>
        </button>`).join('')}
      </div>
      <details id="material-extra" hidden>
        <summary></summary>
        <p id="material-hint"></p>
        <textarea id="hw5-material" aria-label="补充资料" aria-describedby="material-hint" rows="3">${esc(data.material)}</textarea>
      </details>
      <div class="helper-box article-helper">
        <button type="button" class="btn-gold" id="btn-copy-draft-helper">复制文章生成提示词</button>
        <p id="article-tip"></p>
      </div>
      <label class="field">
        <span>把 AI 写好的文章粘贴回来</span>
        <textarea id="hw5-draft" rows="7" placeholder="核对标题、事实与数字后，把完整文章粘贴到这里。">${esc(data.draft)}</textarea>
      </label>
    </div>`;
  }

  function readWriting(id) {
    if (id==='hw3') {
      const [stats,...facts] = $$('#evidence-list .evidence-card').map(el=>({
        fact:$('textarea',el).value.trim(),source:$('select',el).value
      }));
      return {targetQuestion:$('#hw3-question').value.trim(),stats:stats.fact,statsSource:stats.source,facts};
    }
    if (id==='hw4') {
      const rows = Prompts.reviewEvidence(getMyRecord().hw);
      const cards = $$('#form-hw4 .sentence');
      const reviews = cards.map((card,i)=>({
        ...rows[i],mode:card.dataset.mode,result:card.dataset.mode?$('textarea',card).value.trim():''
      }));
      const {beforeFluff,afterFact}=Prompts.reviewSummary(reviews);
      return {reviews,beforeFluff,afterFact};
    }
    return {articleType:$('.article-types [aria-pressed=true]')?.dataset.article||'',
      material:$('#hw5-material').value.trim(),criteria:'',draft:$('#hw5-draft').value.trim()};
  }

  function bindEvidence() {
    const save = ()=>scheduleTypingReport('hw3',readWriting('hw3'));
    const pick=$('#hw3-pick'), question=$('#hw3-question');
    if (pick) pick.onchange=()=>{
      question.hidden=Boolean(pick.value);
      question.value=pick.value;
      if (!pick.value) question.focus();
      save();
    };
    question.oninput=save;
    const list=$('#evidence-list');
    list.oninput=save;
    $('#add-fact').onclick=()=>{
      list.insertAdjacentHTML('beforeend',evidenceCard(list.children.length));
      $('textarea',list.lastElementChild).focus();
    };
  }

  // 手机软键盘可能只缩小可视区域，固定在布局底部的提交按钮会落在键盘后。
  function positionReviewBar() {
    const vv=window.visualViewport;
    const bar=$('#sec-hw:not([hidden]) .review-submit');
    if (!vv || !bar) return;
    const lift=vv.scale===1 ? Math.max(0,window.innerHeight-vv.height-vv.offsetTop) : 0;
    bar.style.bottom=lift+'px';
  }
  window.visualViewport?.addEventListener('resize',positionReviewBar);
  window.visualViewport?.addEventListener('scroll',positionReviewBar);

  function bindReview() {
    positionReviewBar();
    const cards = $$('#form-hw4 .sentence');
    const submit=$('#btn-submit-hw'), next=$('#btn-next-hw');
    const counter=$('#review-count'), status=$('#review-status');
    if (!cards.length) {
      counter.textContent='还没有原句';
      status.textContent='请先提交第 3 关';
      submit.disabled=true;
      return;
    }
    const sess=Sync.getStudentSession();
    const last=Sync.getSnapshot().students[sess.studentKey]?.hw?.hw4;
    function update(payload) {
      const complete=payload.reviews.filter(Prompts.isReviewComplete).length;
      const saved=last?.submittedAt && complete===cards.length && last.reviews?.length===cards.length &&
        payload.reviews.every((r,i)=>Object.keys(r).every(key=>r[key]===last.reviews[i]?.[key]));
      counter.textContent=`已完成 ${complete} / ${cards.length} 句`;
      status.textContent=saved?'✓ 已提交给老师':complete===cards.length?'全部核对完了':'还有 '+(cards.length-complete)+' 句待核对';
      status.classList.toggle('done',Boolean(saved));
      if (next) next.hidden=!saved;
      submit.hidden=Boolean(saved && next);
      submit.disabled=Boolean(saved || submit.dataset.saving);
      submit.textContent=submit.dataset.saving?'提交中…':saved?'已提交 ✓':last?.submittedAt?'重新提交第 4 关':'提交第 4 关';
      const pending=cards.filter(c=>!c.dataset.mode).length;
      $('#keep-all').hidden=!pending;
      $('#keep-all').textContent=pending===cards.length?'全部确认无空话':'剩余原句无空话';
      cards.forEach((card,i)=>{
        if (Prompts.isReviewComplete(payload.reviews[i])) {
          card.classList.remove('needs-review');
          $('.review-error',card).hidden=true;
        }
      });
    }
    function save() {
      const payload=readWriting('hw4');
      update(payload);
      scheduleTypingReport('hw4',payload);
    }
    function show(card) {
      const mode = card.dataset.mode, field=$('textarea',card);
      $$('.chip',card).forEach(b=>{
        const on=b.dataset.decision===mode;
        b.classList.toggle('on',on);
        b.setAttribute('aria-pressed',String(on));
      });
      $('.final-line',card).hidden=!mode;
      field.readOnly=mode==='keep';
      const hint=$('.edit-hint',card);
      hint.hidden=mode!=='edit';
      const hits=[...new Set(field.value.match(fluffPattern)||[])];
      hint.textContent=hits.length?`试着把“${hits.join('、')}”换成能核实的数字或做法。`:'写清费用、时间、数量或实际做法。';
    }
    function choose(card,mode) {
      const field=$('textarea',card);
      $('.review-error',card).hidden=true;
      card.classList.remove('needs-review');
      if (mode==='keep' || !card.dataset.mode) field.value=$('.original',card).textContent;
      card.dataset.mode=mode;
      show(card);
    }
    cards.forEach(card=>{
      show(card);
      $$('[data-decision]',card).forEach(b=>b.onclick=()=>{
        choose(card,b.dataset.decision);
        save();
        if (card.dataset.mode==='edit') {
          const field=$('textarea',card);
          field.focus({preventScroll:true});
          field.scrollIntoView({block:'center'});
        }
      });
      $('textarea',card).oninput=()=>{show(card);save()};
    });
    $('#keep-all').onclick=()=>{
      cards.filter(c=>!c.dataset.mode).forEach(c=>choose(c,'keep'));
      save();
    };
    update(readWriting('hw4'));
  }

  function bindArticle() {
    const options = $$('[data-article]'), extra=$('#material-extra');
    const copy=$('#btn-copy-draft-helper'), material=$('#hw5-material'), article=$('#hw5-draft');
    const save = ()=>scheduleTypingReport('hw5',readWriting('hw5'));
    const key = 'geo_article_versions_' + Sync.getStudentSession().studentKey;
    let versions = {};
    try { versions=JSON.parse(sessionStorage.getItem(key)) || {}; } catch (_) {}
    function update() {
      const type=readWriting('hw5').articleType;
      copy.disabled=!type;
      const compare=type==='comparison';
      extra.hidden=!(compare || type==='case');
      extra.open=!extra.hidden;
      $('summary',extra).textContent=compare?'补充同行资料':'补充真实案例';
      $('#material-hint').textContent='先写几句'+(compare?'同行资料':'真实经历')+'，资料齐了就能一次成稿。留空直接发给 AI，它会先追问 1～2 个细节再写。';
      material.placeholder=compare?'另一家商家叫什么？提供什么服务，怎么收费？在哪里查到的？':'顾客遇到什么难题？你怎么做的？最后交付了什么？请隐去姓名和联系方式。';
      const ai=Prompts.buildSixGridProfile(getMyRecord()).aiPlatforms[0];
      const chosen=Prompts.ARTICLE_TYPES.find(t=>t.id===type);
      $('#article-tip').textContent=chosen?`把提示词发给${ai}。交稿前读一遍，${chosen.check}`:'先选一种文章，再复制提示词。';
    }
    options.forEach(b=>b.onclick=()=>{
      const old=readWriting('hw5');
      if (old.articleType===b.dataset.article) return;
      if (old.articleType) {
        versions[old.articleType]=old;
        try { sessionStorage.setItem(key,JSON.stringify(versions)); } catch (_) {}
      }
      options.forEach(o=>o.setAttribute('aria-pressed',String(o===b)));
      const cached=versions[b.dataset.article];
      if (old.articleType) article.value=cached?.draft||'';
      material.value=cached?.material||'';
      update();save();
    });
    article.oninput=material.oninput=save;
    copy.onclick=()=>{
      const me=getMyRecord();
      me.hw.hw5=readWriting('hw5');
      copyToClipboard(Prompts.buildGuideDraftHelperPrompt(me),'已复制，请粘贴到 AI 工作台生成文章');
    };
    update();
  }

  function renderActiveHwStage(snap, me) {
    try { sessionStorage.setItem('geo_hw_step_' + me.studentKey, String(activeHwIdx)); } catch (_) {}
    const st = stages[activeHwIdx];
    const isOpen = Boolean((snap.room.unlockedHw || [])[activeHwIdx]);
    const data = me.hw[st.id] || {};
    const isDone = Boolean(data.submittedAt);
    const mount = $('#hw-stage-mount');

    if (!isOpen) {
      mount.innerHTML = `<div class="stage-card">
        <div class="locked-box">
          ${art('lock', 112, 'float')}
          <span class="stage-kicker">STAGE ${st.code} · ${st.title}</span>
          <h3>等待老师讲到本节后解锁</h3>
          <p>跟着老师的课堂节奏一步步来，老师在课件上解锁第 ${activeHwIdx + 1} 关后，这里会自动开放填写。</p>
        </div>
      </div>`;
      return;
    }

    const nextUnlocked = Boolean((snap.room.unlockedHw || [])[activeHwIdx + 1]);
    let formBody = '';

    if (st.id === 'hw1') {
      const prefix = data.prefix != null ? data.prefix : me.city;
      const core = data.core || '';
      const qs = Array.isArray(data.questions) && data.questions.length === 3
        ? data.questions
        : [
            { suffix: '哪家好？', full: '' },
            { suffix: '有推荐吗？', full: '' },
            { suffix: '怎么选不踩坑？', full: '' }
          ];
      formBody = `<div class="hw-form" id="form-hw1">
        <div class="grid-2">
          <label class="field">
            <span>前缀词（城市 / 商圈 / 哪类客户）<em>*</em></span>
            <input type="text" id="hw1-prefix" value="${esc(prefix)}" placeholder="例：丹东市区 / 带80岁老人 / 产后宝妈">
          </label>
          <label class="field">
            <span>核心主词（最想被 AI 推荐的具体业务）<em>*</em></span>
            <input type="text" id="hw1-core" value="${esc(core)}" placeholder="例：上门拍全家福 / 一对一器械普拉提">
          </label>
        </div>

        ${[0, 1, 2].map((i) => {
          const item = qs[i] || { suffix: st.suffixOptions[i], full: '' };
          return `<div class="sub-card" data-qrow="${i}">
            <div class="sub-card-head">
              <span>买单词 0${i + 1}</span>
              <small>点后缀可自动拼句，也可直接手改</small>
            </div>
            <div class="chips">
              ${st.suffixOptions.map((suf) => `<button type="button" class="chip ${item.suffix === suf ? 'on' : ''}" data-qidx="${i}" data-suf="${esc(suf)}">＋${esc(suf)}</button>`).join('')}
            </div>
            <input type="text" class="hw1-full" data-qfull="${i}" value="${esc(item.full)}" placeholder="完整提问，如：${esc((prefix || '丹东') + (core || '上门拍全家福') + (item.suffix || '哪家好？'))}">
          </div>`;
        }).join('')}
      </div>`;
    } else if (st.id === 'hw2') {
      const pickedAi = Array.isArray(data.aiPlatforms) && data.aiPlatforms.length ? data.aiPlatforms : ['豆包'];
      const pickedMedia = Array.isArray(data.mediaAccounts) ? data.mediaAccounts : [];
      formBody = `<div class="hw-form" id="form-hw2">
        <div class="sub-card">
          <div class="sub-card-head"><span>01 · 你准备主攻的 AI 平台（可多选）<em>*</em></span></div>
          <div class="chips" id="hw2-ai-chips">
            ${st.aiOptions.map((opt) => `<button type="button" class="chip ${pickedAi.includes(opt) ? 'on' : ''}" data-ai="${esc(opt)}">${esc(opt)}</button>`).join('')}
          </div>
        </div>

        <div class="sub-card">
          <div class="sub-card-head"><span>02 · 参考资料里常出现、且你能注册发布的平台（选 2～4 个）<em>*</em></span></div>
          <div class="chips" id="hw2-media-chips">
            ${st.mediaOptions.map((opt) => `<button type="button" class="chip ${pickedMedia.includes(opt) ? 'on' : ''}" data-media="${esc(opt)}">${esc(opt)}</button>`).join('')}
          </div>
          <input type="text" id="hw2-custom" value="${esc(data.customMedia || '')}" placeholder="其他行业垂直平台（选填，如：携程 / 大众点评 / 垂直媒体）">
        </div>

        <label class="field">
          <span>03 · 实测小记（选填：刚才搜你的词，AI 引用了谁？）</span>
          <input type="text" id="hw2-note" value="${esc(data.note || '')}" placeholder="例：豆包引用了 2 篇头条号和 1 篇搜狐号，目前还没有我家">
        </label>
      </div>`;
    } else if (st.id === 'hw3') {
      formBody=evidenceForm(me,data);
    } else if (st.id === 'hw4') {
      formBody=reviewForm(me,data,nextUnlocked);
    } else if (st.id === 'hw5') {
      formBody=articleForm(data);
    }

    mount.innerHTML = `<div class="stage-card${st.id==='hw4'?' review-stage':''}">
      <div class="stage-head">
        <div class="stage-head-left">
          ${art(st.art, 74, 'float')}
          <div>
            <span class="stage-kicker">课堂作业 ${st.code} / 05 · 默认 ${st.minutes} 分钟</span>
            <h2>${st.fullTitle}</h2>
            <p>${st.desc}</p>
          </div>
        </div>
        ${st.id==='hw4'?'':`<span class="status-tag ${isDone ? 'done' : ''}">${isDone ? '✓ 已提交到老师端' : '待提交'}</span>`}
      </div>

      ${formBody}

      ${st.id==='hw4'?'':`<div class="stage-actions">
        ${activeHwIdx > 0 ? `<button type="button" id="btn-prev-hw" class="ghost-sm">← 上一关</button>` : '<span></span>'}
        <div style="display:flex;gap:10px;align-items:center;">
          ${isDone && activeHwIdx < 4 && nextUnlocked ? `<button type="button" id="btn-next-hw" class="btn-outline">下一关 →</button>` : ''}
          <button type="button" id="btn-submit-hw" class="btn-gold">${isDone ? '更新本关作业 ✓' : '提交本关作业 →'}</button>
        </div>
      </div>`}
    </div>`;

    bindHwEvents(st);
  }

  function collectHwData(stId) {
    if (stId === 'hw1') {
      const prefix = $('#hw1-prefix').value.trim();
      const core = $('#hw1-core').value.trim();
      const questions = [0, 1, 2].map((i) => {
        const activeChip = $(`[data-qidx="${i}"].on`);
        const suffix = activeChip ? activeChip.dataset.suf : '哪家好？';
        const inputVal = $(`[data-qfull="${i}"]`).value.trim();
        const full = inputVal || (prefix && core ? `${prefix}${core}${suffix}` : '');
        return { prefix, core, suffix, full };
      });
      return { prefix, core, questions };
    }
    if (stId === 'hw2') {
      const aiPlatforms = $$('#hw2-ai-chips .chip.on').map((b) => b.dataset.ai);
      const mediaAccounts = $$('#hw2-media-chips .chip.on').map((b) => b.dataset.media);
      const customMedia = $('#hw2-custom').value.trim();
      const note = $('#hw2-note').value.trim();
      return { aiPlatforms, mediaAccounts, customMedia, note };
    }
    return readWriting(stId);
  }

  function bindHwEvents(st) {
    const prevBtn = $('#btn-prev-hw');
    if (prevBtn) prevBtn.onclick = () => {
      activeHwIdx = Math.max(0, activeHwIdx - 1);
      window.scrollTo(0,0);
      renderedHwSignature = '';
      renderAll(true);
      Sync.reportStudentProgress({ currentStage: currentStageCode(), activeAction: 'viewing' });
    };
    const nextBtn = $('#btn-next-hw');
    if (nextBtn) nextBtn.onclick = () => {
      activeHwIdx = Math.min(4, activeHwIdx + 1);
      window.scrollTo(0,0);
      renderedHwSignature = '';
      renderAll(true);
      Sync.reportStudentProgress({ currentStage: currentStageCode(), activeAction: 'viewing' });
    };

    if (st.id === 'hw1') {
      const syncAutoCompose = (qIdx) => {
        const p = $('#hw1-prefix').value.trim();
        const c = $('#hw1-core').value.trim();
        const indices = qIdx != null ? [qIdx] : [0, 1, 2];
        indices.forEach((i) => {
          const inp = $(`[data-qfull="${i}"]`);
          const suf = ($(`[data-qidx="${i}"].on`) || {}).dataset?.suf || '哪家好？';
          if (p && c && (!inp.dataset.manual || qIdx != null)) {
            inp.value = `${p}${c}${suf}`;
          }
        });
        scheduleTypingReport('hw1', collectHwData('hw1'));
      };
      $('#hw1-prefix').oninput = () => syncAutoCompose();
      $('#hw1-core').oninput = () => syncAutoCompose();
      $$('.hw1-full').forEach((inp) => {
        inp.oninput = () => {
          inp.dataset.manual = inp.value.trim() ? '1' : '';
          scheduleTypingReport('hw1', collectHwData('hw1'));
        };
      });
      $$('[data-qidx]').forEach((chip) => {
        chip.onclick = () => {
          const qi = Number(chip.dataset.qidx);
          $$(`[data-qidx="${qi}"]`).forEach((c) => c.classList.toggle('on', c === chip));
          syncAutoCompose(qi);
        };
      });
    } else if (st.id === 'hw2') {
      $$('#hw2-ai-chips .chip, #hw2-media-chips .chip').forEach((chip) => {
        chip.onclick = () => {
          chip.classList.toggle('on');
          scheduleTypingReport('hw2', collectHwData('hw2'));
        };
      });
      $('#hw2-custom').oninput = () => scheduleTypingReport('hw2', collectHwData('hw2'));
      $('#hw2-note').oninput = () => scheduleTypingReport('hw2', collectHwData('hw2'));
    } else if (st.id === 'hw3') {
      bindEvidence();
    } else if (st.id === 'hw4') {
      bindReview();
    } else if (st.id === 'hw5') {
      bindArticle();
    }

    $('#btn-submit-hw').onclick = async () => {
      if (!Sync.getSnapshot().room.unlockedHw[st.index]) {
        renderAll(true);
        return toast('老师已锁定本关，草稿已保留');
      }
      const payload = collectHwData(st.id);
      if (st.id === 'hw1' && (!payload.core || !payload.questions.some((q) => q.full))) {
        toast('请至少填写核心主词与 1 条完整买单词提问');
        return;
      }
      if (st.id === 'hw2' && !payload.aiPlatforms.length) {
        toast('请至少勾选 1 个主攻 AI 平台');
        return;
      }
      if (st.id === 'hw2' && !payload.mediaAccounts.length && !payload.customMedia) {
        toast('请勾选至少 1 个自家可注册发布的平台');
        return;
      }
      if (st.id === 'hw3' && !Prompts.reviewEvidence({hw3:payload}).length) {
        toast('请至少写一句能查证的事实，比如上门费怎么收');
        return;
      }
      if (st.id==='hw4') {
        if (!payload.reviews.length) return toast('请先在「拿出证据」填写原句');
        const i=payload.reviews.findIndex(r=>!Prompts.isReviewComplete(r));
        if (i>=0) {
          const card=$$('#form-hw4 .sentence')[i], error=$('.review-error',card);
          const msg=payload.reviews[i].mode==='edit'?'请改好这句话，或点「我确认无空话」。':'请选择「迭代」或「我确认无空话」。';
          error.textContent=msg;
          error.hidden=false;
          card.classList.add('needs-review');
          card.scrollIntoView({block:'center'});
          return toast(`第 ${i+1} 句还没完成`);
        }
      }
      if (st.id==='hw5') {
        if (!payload.articleType) return toast('请先选择文章类型');
        if (!payload.draft) return toast('请把 AI 写好的文章粘贴回来再提交');
        const me=getMyRecord();
        me.hw.hw5=payload;
        if (payload.draft===Prompts.buildGuideDraftHelperPrompt(me).trim()) {
          return toast('请把提示词发给 AI，再把生成的文章粘贴回来');
        }
      }

      clearTimeout(typingTimer);
      const sess = Sync.getStudentSession();
      const button = $('#btn-submit-hw');
      button.disabled=true;
      const label=button.textContent;
      if (st.id==='hw4') {
        button.dataset.saving='true';
        button.textContent='提交中…';
      }
      const saved = await Sync.reportStudentProgress({
        currentStage: currentStageCode(), activeAction: 'submitted',
        hw: { [st.id]: {...payload,submittedAt:Date.now()} }
      });
      button.disabled=false;
      delete button.dataset.saving;
      button.textContent=label;
      if (!saved) return toast('同步失败，已保留草稿，请重试');
      if (sess.studentKey!==Sync.getStudentSession()?.studentKey || activeSection!=='hw' || activeHwIdx!==st.index) return;
      const snap = Sync.getSnapshot();
      const draft = getLocalDraft(sess.studentKey);
      // 新草稿只在本机保留到提交成功。网络未返回时不要覆盖新输入。
      if (!snap.room.unlockedHw[st.index]) return;
      if (JSON.stringify(collectHwData(st.id))!==JSON.stringify(payload)) return toast('已交上一版，最新改动请再次提交');
      delete draft[st.id];
      saveLocalDraft(sess.studentKey,draft);
      const nextOpen = Boolean((snap.room.unlockedHw || [])[activeHwIdx + 1]);
      if (activeHwIdx < 4 && nextOpen) {
        toast(`✓ 第 ${activeHwIdx + 1} 关已提交！自动进入下一关`);
        activeHwIdx += 1;
        window.scrollTo(0,0);
        Sync.reportStudentProgress({currentStage:currentStageCode(),activeAction:'viewing'});
      } else {
        toast(`✓ 第 ${activeHwIdx + 1} 关作业已同步给老师！`);
      }
      renderedHwSignature = '';
      renderAll(true);
    };
  }

  // ==================== 搭团队：两次回填与四次自报 ====================
  const team = Prompts.TEAM_STEPS;
  let activeBot = -1;
  let botSignature = '';
  let stepperMarkup = '';
  let savingBot = false;

  function selectBot(idx) {
    activeBot = idx;
    renderAll(true);
    Sync.reportStudentProgress({currentStage: currentStageCode(), activeAction: 'viewing'});
  }

  // 只带上这次派活需要的资料，空缺交给专员追问。
  function teamOrder(bot, me) {
    const p = Prompts.buildSixGridProfile(me);
    const shop = `我在${p.city}经营${p.brand}${p.coreBiz ? '，主营' + p.coreBiz : ''}。`;
    switch (bot.slide) {
      case 17: return shop + '请确认店名、城市和主营业务。缺少的信息先问我，问齐后用一句话复述。';
      case 18: return shop + '请给我 10 个顾客选店时会问的问题，标出优先写的 3 个。缺少主营业务先问我。';
      case 19: return [
        shop, p.targetQuestion && '顾客问“' + p.targetQuestion + '”',
        p.evidence.length && (p.reviewStarted?'已核对的事实':'请先与我核实以下资料')+'\n'+
          p.evidence.map(e=>'• '+Prompts.factText(e.fact)+'。').join('\n'),
        '请用这些资料写一篇攻略，先讲顾客怎么选，再讲我家怎么做。缺问题或事实就先问我，不要编造。'
      ].filter(Boolean).join('\n');
      case 20: return p.draft
        ? '请把下方主稿改成抖音、头条号、搜狐号、公众号四版。保留店名、数字、服务范围、费用与交付条件，等我审核，不要发布。\n\n【主稿】\n'+p.draft
        : '请将我接下来发的主稿改成抖音、头条号、搜狐号、公众号四版。保留关键信息，等我审核，不要发布。请先等我发主稿。';
      case 21: return HOMEWORK[21].demo[0];
      default: return '';
    }
  }

  function renderBotsFollowAlong(snap, me, force) {
    const unlocked = snap.room.unlockedBots;
    if (activeBot < 0 || !unlocked[activeBot]) activeBot = unlocked.lastIndexOf(true);
    const bot = team[activeBot];
    if (bot) {
      try { sessionStorage.setItem('geo_team_step_' + me.studentKey, String(activeBot)); } catch (_) {}
    }
    const stepper = $('#bot-stepper');
    const stepsHtml = team.map((b, i) => {
      const record = me.hw[b.id];
      const label = !unlocked[i] ? '未解锁' : record.helpAt ? '求助中' :
        record.submittedAt ? (HOMEWORK[b.slide].reply ? '已提交' : '已完成') :
        HOMEWORK[b.slide].reply ? '交作业' : '跟练';
      return `<button type="button" class="step-pill ${i===activeBot?'active':''} ${record.submittedAt?'done':''} ${record.helpAt?'helping':''}"
        data-bot-idx="${i}" aria-pressed="${i===activeBot}" ${unlocked[i]?'':'disabled'}>
        <span class="step-title">${b.code} ${b.name.replace(/^GEO/,'').slice(0,2)}</span>
        <span class="step-state">${label}</span></button>`;
    }).join('');
    if (stepperMarkup !== stepsHtml) {
      stepper.innerHTML = stepsHtml;
      stepperMarkup = stepsHtml;
    }
    stepper.onclick = e => {
      const btn = e.target.closest('[data-bot-idx]');
      if (btn && !btn.disabled) selectBot(Number(btn.dataset.botIdx));
    };

    // 心跳和其他同学的提交不会重建自己的输入框。
    const mount = $('#bots-list-mount');
    const record = bot && me.hw[bot.id];
    const sig = JSON.stringify([me.studentKey, activeBot, record, bot?.slide===20 ? me.hw.hw5.draft : null]);
    if (!force && sig === botSignature) return;
    botSignature = sig;
    if (!bot) {
      mount.innerHTML = `<div class="stage-card"><div class="locked-box">${art('lock',90)}
        <h3>等老师解锁第一位员工</h3><p>先雇佣总管，再依次邀请四位专员，最后拉群。</p></div></div>`;
      return;
    }

    const task = HOMEWORK[bot.slide], group = bot.slide === 22;
    const done = Boolean(record.submittedAt), help = Boolean(record.helpAt);
    const hire = BOT_HIRES[bot.slide];
    const reply = task.reply;
    const draftKey = `team-${bot.id}`;
    const cached = getLocalDraft(me.studentKey)[draftKey];
    const draft = cached?.value ?? record.reply ?? '';
    const instruction = {
      17:'等总管自我介绍后，告诉它店名、城市和主营业务。核准它复述的那句话。',
      18:'请它列出 10 个顾客选店时会问的问题，看看哪 3 个值得先写。',
      19:'派活指令会带上顾客的问题和第 4 关定稿。还没做第 4 关，就先核实带入的第 3 关原句。',
      20:me.hw.hw5.draft?.trim()?'派活指令已带上第 5 关的文章。核对后一起发送，收到四版再检查收费和服务范围。':'发出派活指令后，再发核准的主稿。收到四版，核对收费和服务范围。',
      21:'请它生成五列 Excel 空表。不能发附件时，对照示例检查五列表头。',
      22:'确认总管和四位专员都在群里报到，再找到总管发的《战队群使用说明书》。'
    }[bot.slide];
    mount.innerHTML = `<article class="bot-card">
      <div class="bot-top">${art(bot.art,60,'float')}
        <div><span class="stage-kicker">${reply?'课堂作业':'随堂跟练'} · 默认 ${task.sec/60} 分钟</span>
        <h2>${bot.name}</h2></div>
        <button type="button" id="team-help" aria-pressed="${help}">${help?'撤回求助':'我遇到困难'}</button>
      </div>
      ${help?'<p class="team-help-note" role="status">已标记这一步需要帮助。解决后可撤回，完成本步也会取消求助。</p>':''}
      <div class="bot-work">
        <h3>1　${group?'先建群，再发拉群指令':'先新建 Bot，再发角色指令'}</h3>
        <p>${group?'在 AI 工作台点「新建群聊」，勾选总管和四位专员这 5 位同名员工。进群后，把拉群指令粘贴到群里发送。':
          `在 AI 工作台点「＋」新建名为「${bot.name}」的 Bot，再把指令粘贴到它的单聊里发送。每位员工单独建一个。`}</p>
        <div class="bot-btns">
          <button type="button" class="ghost-sm" data-view-bot="${bot.slide}">看提示词</button>
          <button type="button" class="btn-gold btn-sm" data-copy-bot="${bot.slide}">${group?'复制拉群指令':'复制角色指令'}</button>
        </div>
      </div>
      <div class="bot-work">
        <h3>2　${group?'检查五人报到和群说明':bot.slide===17?'让总管确认你的生意':'等专员自我介绍，再派活'}</h3>
        <p>${instruction}</p>
        ${!group?`<button type="button" id="team-order">${bot.slide===17?'复制我的店铺资料':'复制派活指令'}　↗</button>`:''}
        ${bot.slide===21?`<a class="monitor-sheet" href="${GEO_REPORT.path}" download="${GEO_REPORT.file}">下载五列 Excel 示例和空表</a>`:''}
      </div>
      <div class="bot-work">
        ${reply?`<h3><label for="team-reply">3　${reply}</label></h3>
          <textarea id="team-reply" rows="3" maxlength="4000" placeholder="${task.placeholder}">${esc(draft)}</textarea>
          <p class="draft-note" id="team-draft">${cached?'本机草稿，尚未提交':done?(bot.slide===17?'已提交。要接着建档，给总管发“继续”。':'已提交，可修改后重新提交'):'只交总管的原话，请删去电话等私人信息。'}</p>`:
          `<p>${done?'✓ 已完成雇佣，老师可以看到你的确认。':'3　拿到结果后，向老师确认你已完成雇佣。'}</p>`}
        <button type="button" id="team-submit" class="${done?'btn-outline':'btn-gold'}">
          ${reply?(done?'重新提交':'提交作业'):(done?'撤销完成':'已完成雇佣')}</button>
      </div>
    </article>`;

    $('[data-view-bot]', mount).onclick = () => openPromptModal(hire.modalTitle, hire.prompt);
    $('[data-copy-bot]', mount).onclick = () => copyToClipboard(hire.prompt,
      group ? '已复制，请发到刚建好的五人战队群' : '已复制，请发到「'+bot.name+'」的单聊');
    if (!group) $('#team-order').onclick = () => copyToClipboard(teamOrder(bot,getMyRecord()), '已复制，请核对内容后发给' + bot.name);
    const field = $('#team-reply');
    if (field) field.oninput = () => {
      const data = getLocalDraft(me.studentKey);
      data[draftKey] = {value: field.value};
      saveLocalDraft(me.studentKey, data);
      $('#team-draft').textContent = '本机草稿，尚未提交';
    };

    async function submit(change, message) {
      if (savingBot) return;
      if (!Sync.getSnapshot().room.unlockedBots[bot.index]) return toast('老师已收回本步，请等待解锁');
      savingBot = true;
      const controls = [$('#team-help'), $('#team-submit'), field].filter(Boolean);
      controls.forEach(el => el.disabled = true);
      try {
        const saved = await Sync.reportStudentProgress({
          currentStage: 'bot:' + (bot.index+1),
          activeAction: change.submittedAt ? 'submitted' : 'viewing',
          hw: {[bot.id]: change}
        });
        if (!saved) return toast('同步失败，请检查网络后重试');
        if (change.reply) {
          const data = getLocalDraft(me.studentKey);
          if (data[draftKey]?.value.trim() === change.reply) delete data[draftKey];
          saveLocalDraft(me.studentKey, data);
        }
        if (Sync.getStudentSession()?.studentKey === me.studentKey) {
          renderAll(true);
          toast(message + (Sync.getSnapshot().mode==='local'?'（本机模式）':''));
        }
      } finally {
        controls.forEach(el => el.disabled = false);
        savingBot = false;
      }
    }
    $('#team-help').onclick = () => submit({helpAt: help?0:Date.now()}, help?'已撤回求助':'已标记求助 · '+bot.name);
    $('#team-submit').onclick = () => {
      if (reply) {
        const text = field.value.trim();
        if (!text || text === hire.prompt || text === teamOrder(bot,getMyRecord())) {
          field.focus();
          return toast('请粘贴总管发来的' + reply.replace(/^总管的/,''));
        }
        return submit({reply:text, submittedAt:Date.now(), helpAt:0}, '✓ 作业已提交');
      }
      if (done) return submit({submittedAt:0}, '已撤销完成');
      return submit({submittedAt:Date.now(), helpAt:0}, '✓ 已确认雇佣'+bot.name);
    };
  }

  // ==================== 渲染模块 3：终极彩蛋（专属 5 人战队总提示词） ====================
  function renderEasterEgg(snap, me) {
    const isOpen = Boolean(snap.room.easterEggOpen);
    const prof = Prompts.buildSixGridProfile(me);
    const mount = $('#egg-stage-mount');

    if (!isOpen) {
      mount.innerHTML = `<div class="stage-card">
        <div class="locked-box">
          ${art('boss', 124, 'float')}
          <span class="stage-kicker">PEAK-END SURPRISE · 结业压轴彩蛋</span>
          <h3>🔒 终极彩蛋将在全课讲完后开启</h3>
          <p>你目前已提交 <em>${prof.completedHwCount} / 5</em> 关打法作业。等老师讲完第三部分全部角色并开启彩蛋后，系统会把你填写的所有资料自动合成为一条<strong>专属 5 人战队建队＋拉群总指令</strong>！</p>
          ${prof.completedHwCount < 5 ? `<button type="button" id="btn-back-fill" class="btn-outline" style="margin-top:8px;">趁现在去补齐剩余作业 →</button>` : `<span class="status-tag done">✓ 5 关弹药已全部备齐，坐等老师开奖！</span>`}
        </div>
      </div>`;
      const backBtn = $('#btn-back-fill');
      if (backBtn) backBtn.onclick = () => $$('.nav-tab')[0].click();
      return;
    }

    const masterPrompt = Prompts.compileMasterTeamPrompt(me);

    mount.innerHTML = `<div class="egg-hero">
      <div class="egg-hero-top">
        ${art('boss', 106, 'float')}
        <div>
          <span class="stage-kicker">🎁 专属彩蛋已合成 · 已装载 ${prof.completedHwCount}/5 关实战作业</span>
          <h2><em>${esc(prof.brand)}</em> · 专属 5 人 GEO 获客战队</h2>
          <p>只需复制下面这一条超长总指令发给你的 AI 工作台，它会一口气建好 5 个带齐你家家底的专属 Bot、自动拉群，并由总管在群里教你 3 句口令直接开跑！</p>
        </div>
      </div>

      <button type="button" id="btn-copy-master" class="btn-gold btn-xl">
        <span>⚡ 一键复制 · 我的专属 5 人战队总指令</span>
      </button>

      <div class="six-grid">
        ${prof.cells.map((c) => `<div class="six-cell">
          <div class="six-cell-head">
            <span>${c.no} · ${esc(c.label)}</span>
            <i class="${c.filled ? '' : 'wait'}">${c.filled ? '✓ 已注入' : '进群自动补问'}</i>
          </div>
          <p>${esc(c.value)}</p>
        </div>`).join('')}
      </div>

      <div class="egg-how">
        <strong>复制后怎么用？（零基础 3 步搞定）</strong>
        <ol>
          <li>点击上方金色按钮，一键复制整段专属建队总指令；</li>
          <li>打开你的 AI 工作台（新开一个对话，直接粘贴发送）；</li>
          <li>AI 会自动建好 5 个带齐你家资料的 Bot 并拉起<strong>「${esc(prof.brand)}·GEO获客战队」</strong>群聊——群里 <strong>5 位专员会依次向你自我介绍</strong>，主 Bot<strong>「GEO总管」</strong>会给你发一份大白话群使用说明，你只需在群里回<strong>“开跑”</strong>两个字就能直接拿走多平台成稿！</li>
        </ol>
      </div>

      <div class="master-preview">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <button type="button" id="btn-toggle-master-pre" class="ghost-sm">${showMasterPre ? '收起提示词原文 ▲' : '展开查看专属长提示词原文（' + masterPrompt.length + ' 字）▼'}</button>
          <button type="button" id="btn-edit-hw-again" class="text-btn">想微调资料？回去改作业会自动同步更新</button>
        </div>
        ${showMasterPre ? `<pre>${esc(masterPrompt)}</pre>` : ''}
      </div>
    </div>`;

    $('#btn-copy-master').onclick = async () => {
      const ok = await copyToClipboard(masterPrompt, `🎉 已复制【${prof.brand}·专属 5 人战队】总指令！快粘贴到你的 AI 工作台吧`);
      if (ok) {
        Sync.reportStudentProgress({ currentStage: 'egg', activeAction: 'copied_egg', copiedEgg: true });
      }
    };
    $('#btn-toggle-master-pre').onclick = () => {
      showMasterPre = !showMasterPre;
      renderEasterEgg(Sync.getSnapshot(), getMyRecord());
    };
    $('#btn-edit-hw-again').onclick = () => $$('.nav-tab')[0].click();
  }

  // ==================== 全局同步渲染（保护输入焦点不丢失） ====================
  function updateConnectionBadges(snap) {
    const modeTxt = snap.mode === 'cloud' ? '云端实时联机' : snap.mode === 'server' ? '课堂实时联机' : '本机实时联动';
    const authLabel = $('#auth-sync-label');
    if (authLabel) {
      authLabel.className = 'sync-pill ' + (snap.mode === 'local' ? 'local' : '');
      authLabel.innerHTML = `<i class="dot"></i>${modeTxt}`;
    }
    const appPill = $('#app-sync-pill');
    if (appPill) {
      appPill.className = 'sync-pill ' + (snap.mode === 'local' ? 'local' : '');
      $('#app-sync-txt').textContent = modeTxt;
    }
  }

  function renderAll(forceStage = false) {
    const snap = Sync.getSnapshot();
    updateConnectionBadges(snap);
    // 等恢复上一次所在的练习后再渲染，避免同步初始化把记录重置到第一关。
    if ($('#app-view').hidden) return;

    const me = getMyRecord();
    if (!me) return;

    const prof = Prompts.buildSixGridProfile(me);
    const teamDone = team.filter(b => me.hw[b.id].submittedAt).length;
    const eggOpen = Boolean(snap.room.easterEggOpen);

    $('#badge-hw').textContent = `${prof.completedHwCount}/5`;
    $('#badge-bots').title = '已完成的组队步骤';
    $('#badge-bots').textContent = `${teamDone}/6`;
    $('#badge-egg').textContent = eggOpen ? '已开启' : '🔒';
    $('#tab-egg-btn').classList.toggle('egg-ready', eggOpen);
    $('#egg-unlocked-banner').hidden = !(eggOpen && activeSection !== 'egg');

    // 检测老师刚刚新解锁了哪一关，主动弹金色提示
    const curHwArr = (snap.room.unlockedHw || []).map(Boolean);
    const curBotArr = (snap.room.unlockedBots || []).map(Boolean);
    if (prevUnlockedHw) {
      curHwArr.forEach((v, idx) => {
        if (v && !prevUnlockedHw[idx]) {
          toast(`🔓 老师已解锁：第 ${idx + 1} 关 · ${stages[idx].title}`);
        }
      });
    }
    if (prevUnlockedBots) {
      curBotArr.forEach((v, idx) => {
        if (v && !prevUnlockedBots[idx]) {
          // 新解锁时只跟随已完成的步骤，不打断尚在输入或重写的回复。
          if (activeSection === 'bots' && (activeBot < 0 ||
            (me.hw[team[activeBot].id].submittedAt && !me.hw[team[activeBot].id].helpAt &&
             !getLocalDraft(me.studentKey)['team-' + team[activeBot].id]))) {
            activeBot = idx;
            Sync.reportStudentProgress({currentStage: currentStageCode(), activeAction: 'viewing'});
          }
          toast(`🔓 老师已解锁跟练：${Prompts.TEAM_STEPS[idx].name}`);
        }
      });
    }
    if (prevEggOpen === false && eggOpen) {
      fireConfetti();
      toast('🎁 终极彩蛋已开启！快点击「专属战队彩蛋」领取你的 5 人战队');
    }
    prevUnlockedHw = curHwArr;
    prevUnlockedBots = curBotArr;
    prevEggOpen = eggOpen;

    if (activeSection === 'hw') {
      renderHwStepper(snap, me);
      const isOpen = Boolean(curHwArr[activeHwIdx]);
      const isDone = Boolean(me.hw[stages[activeHwIdx].id]?.submittedAt);
      const source=activeHwIdx===3 ? JSON.stringify(me.hw.hw3) : '';
      const sig = `${activeHwIdx}:${isOpen}:${isDone}:${!!curHwArr[activeHwIdx+1]}:${source}`;
      const focusedInput = document.activeElement && $('#hw-stage-mount')?.contains(document.activeElement) &&
        ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName);
      if (forceStage || (sig !== renderedHwSignature && (!focusedInput || !isOpen))) {
        renderedHwSignature = sig;
        renderActiveHwStage(snap, me);
      }
    } else if (activeSection === 'bots') {
      renderBotsFollowAlong(snap, me, forceStage);
    } else if (activeSection === 'egg') {
      renderEasterEgg(snap, me);
    }
  }

  // 在线心跳（每 12 秒上报当前停留环节，方便老师端实时监控谁在线、停在哪一关）
  setInterval(() => {
    if (!document.hidden && Sync.getStudentSession()) {
      Sync.reportStudentProgress({ currentStage: currentStageCode() });
    }
  }, 12000);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Sync.getStudentSession()) {
      Sync.reportStudentProgress({ currentStage: currentStageCode() });
    }
  });

  // 启动同步
  Sync.subscribe(() => renderAll(false));
  Sync.init().then(() => {
    if (Sync.getStudentSession()) enterWorkspace();
    else renderAll(false);
  });
})();
