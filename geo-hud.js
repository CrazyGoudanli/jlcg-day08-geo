// 九炼成钢 DAY 08 · GEO 主课件老师端课堂监控悬浮窗（扫码入场 + 实时进度墙 + 逐关解锁 + 投屏点评 + 终极彩蛋）
(function () {
  'use strict';

  const Sync = window.GEOClassroomSync;
  const Prompts = window.GEOClassroomPrompts;
  const stage = document.getElementById('stage');
  if (!stage || !Sync || !Prompts) return;

  const role = new URLSearchParams(location.search).get('jl'); // null | 'cur' | 'next' | 'aud'
  if (role === 'next') return; // 演讲者模式“下一页小预览”不渲染悬浮窗

  const isAudienceOnly = role === 'aud';
  if (isAudienceOnly) stage.classList.add('hud-hide-pill');

  const esc = (t) =>
    String(t == null ? '' : t)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  function getCurrentSlideNo() {
    const m = location.hash.match(/^#p(\d+)$/);
    return m ? Number(m[1]) : 1;
  }

  function showSlideToast(msg) {
    const el = document.getElementById('notice');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(el._hudTimer);
    el._hudTimer = setTimeout(() => { el.hidden = true; }, 3000);
  }

  // 创建老师端全屏入口门禁（仅主窗口/独立放映窗口，演讲者模式内嵌 iframe 由 presenter.html 统一门禁）
  let teacherGate = null;
  if (role !== 'cur' && role !== 'next') {
    teacherGate = document.createElement('div');
    teacherGate.id = 'geo-teacher-gate';
    teacherGate.hidden = Sync.isTeacherAuthed();
    teacherGate.innerHTML = `<div class="gate-card">
      <div class="gate-brand">
        <img src="media/brand/qieman-logo.png" alt="且曼学院 AI">
        <span class="gate-tag">DAY 08 · 老师端</span>
      </div>
      <h2>进入 GEO 流量实战课件</h2>
      <p>请输入老师密码以进入课件并开启课堂控场权限。</p>
      <form id="geo-gate-form" autocomplete="off">
        <input id="geo-gate-pass" type="password" placeholder="请输入老师密码" required>
        <button type="submit">进入课件 →</button>
      </form>
      <div class="gate-err" id="geo-gate-err"></div>
      <div class="gate-foot"><a href="student.html">我是学员，进入学员实战台 →</a></div>
    </div>`;
    document.body.appendChild(teacherGate);
    ['wheel', 'touchstart', 'touchend', 'click'].forEach((ev) => {
      teacherGate.addEventListener(ev, (e) => e.stopPropagation());
    });
    const gateForm = teacherGate.querySelector('#geo-gate-form');
    const gatePass = teacherGate.querySelector('#geo-gate-pass');
    const gateErr = teacherGate.querySelector('#geo-gate-err');
    gateForm.onsubmit = async (e) => {
      e.preventDefault();
      gateErr.textContent = '';
      try {
        await Sync.loginTeacher(gatePass.value);
        gatePass.value = '';
        teacherGate.hidden = true;
      } catch (err) {
        gateErr.textContent = err.message || '老师密码错误，请重试';
        gatePass.select();
      }
    };
    if (!teacherGate.hidden) setTimeout(() => gatePass.focus(), 60);
  }

  function syncTeacherGate() {
    if (!teacherGate) return;
    const authed = Sync.isTeacherAuthed();
    teacherGate.hidden = authed;
    if (!authed) {
      const inp = teacherGate.querySelector('#geo-gate-pass');
      if (inp && document.activeElement !== inp) setTimeout(() => inp.focus(), 40);
    }
  }

  // 创建悬浮胶囊按钮与展开遮罩
  const pill = document.createElement('button');
  pill.id = 'geo-hud-pill';
  pill.type = 'button';
  pill.title = '打开学员实战监控与解锁台（快捷键 H）';
  stage.appendChild(pill);

  const mask = document.createElement('div');
  mask.id = 'geo-hud-mask';
  mask.hidden = true;
  stage.appendChild(mask);

  // 阻断浮层内的键盘、滚轮和点击冒泡到主课件翻页逻辑
  [' wheel', 'touchstart', 'touchend', 'click'].forEach((ev) => {
    mask.addEventListener(ev.trim(), (e) => e.stopPropagation());
  });
  pill.addEventListener('click', (e) => {
    e.stopPropagation();
    openHud();
  });

  window.addEventListener(
    'keydown',
    (e) => {
      if (teacherGate && !teacherGate.hidden) {
        e.stopPropagation();
        return;
      }
      if (isAudienceOnly) return;
      if (!mask.hidden) {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          closeHud();
          return;
        }
        e.stopPropagation();
        return;
      }
      if (!e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'h') {
        const tag = document.activeElement?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          e.preventDefault();
          e.stopPropagation();
          openHud();
        }
      }
    },
    true
  );

  let hudOpen = false;
  let teamDetail = '';
  let hudTab = 'monitor'; // 'monitor' | 'team' | 'qr' | 'review' | 'settings'
  let reviewStudentKey = '';
  let isRefreshing = false;
  let lastRefreshTime = formatNowTime();

  function formatNowTime() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  }

  async function openHud(tab, stuKey) {
    hudOpen = true;
    hudTab = tab || (Prompts.TEAM_STEPS.some(b => b.slide === getCurrentSlideNo()) ? 'team' : 'monitor');
    teamDetail = '';
    if (stuKey) reviewStudentKey = stuKey;
    mask.hidden = false;
    renderHud();
    // 打开浮窗瞬间拉取一次最新数据（同时保留正在输入的值）
    if (Sync.refreshNow) {
      await Sync.refreshNow();
      lastRefreshTime = formatNowTime();
      if (hudOpen) renderHud();
    }
    syncSpotlightIfDualScreen();
  }

  function closeHud() {
    hudOpen = false;
    mask.hidden = true;
    if (role === 'cur' && Sync.isTeacherAuthed() && Sync.getSnapshot().room.spotlight) {
      Sync.updateRoom({ spotlight: null }).catch(() => {});
    }
  }

  function syncSpotlightIfDualScreen() {
    if (role !== 'cur' || !Sync.isTeacherAuthed()) return;
    if (hudOpen && (hudTab === 'qr' || (hudTab === 'review' && reviewStudentKey))) {
      Sync.updateRoom({
        spotlight: { tab: hudTab, studentKey: reviewStudentKey || '' }
      }).catch(() => {});
    } else if (Sync.getSnapshot().room.spotlight) {
      Sync.updateRoom({ spotlight: null }).catch(() => {});
    }
  }

  // 根据当前课件页码推荐一键解锁动作
  function getSlideUnlockSuggestion(snap) {
    const slide = getCurrentSlideNo();
    const hwIdx = Prompts.HW_STAGES.findIndex((h) => h.slide === slide);
    if (hwIdx >= 0 && !(snap.room.unlockedHw || [])[hwIdx]) {
      return {
        kind: 'hw',
        index: hwIdx,
        label: `✨ 当前在第 ${slide} 页：一键解锁「作业 0${hwIdx + 1} · ${Prompts.HW_STAGES[hwIdx].title}」`
      };
    }
    const botIdx = Prompts.TEAM_STEPS.findIndex((b) => b.slide === slide);
    if (botIdx >= 0 && !(snap.room.unlockedBots || [])[botIdx]) {
      return {
        kind: 'bot',
        index: botIdx,
        label: `✨ 当前在第 ${slide} 页：一键解锁「${Prompts.TEAM_STEPS[botIdx].name}」`
      };
    }
    if (slide >= 21 && !snap.room.easterEggOpen) {
      return {
        kind: 'egg',
        index: 0,
        label: '🎁 已讲到收尾环节：一键开启「终极彩蛋 · 全班合成专属 4 人战队」'
      };
    }
    return null;
  }

  function renderPill(snap) {
    const list = Object.values(snap.students || {});
    const onlineCount = list.filter((s) => Sync.isStudentOnline(s)).length;
    const totalCount = list.length;
    const isLocal = snap.mode === 'local';
    pill.innerHTML = `<i class="hud-dot ${isLocal ? 'local' : ''}"></i>
      <span>学员实战台</span>
      <small>${totalCount ? `${onlineCount}/${totalCount} 在线` : '扫码监控'}</small>`;
  }

  function renderQrView(snap) {
    const url = Sync.getStudentEntryUrl();
    const qrSvg = window.QRCodeSVG ? window.QRCodeSVG.generate(url, { pad: 2 }) : '';
    return `<div class="qr-stage">
      <div class="qr-card-box">
        ${qrSvg}
        <span>微信 / 手机浏览器扫码进入</span>
      </div>
      <div class="qr-guide">
        <h2>扫码进入<em> GEO 课堂实战台</em></h2>
        <div class="qr-steps">
          <div><b>01</b><span>选自己的名字，输入学员密码即可进入实战台</span></div>
          <div><b>02</b><span>完成 5 关打法作业，再跟老师分 4 步组队</span></div>
          <div><b>03</b><span>结业开启彩蛋，一键复制<em>专属 4 人 GEO 战队</em>！</span></div>
        </div>
        <div class="qr-pass-pill">学员课堂密码：${esc(Sync.getStudentPasscode ? Sync.getStudentPasscode() : 'qieman1224')}</div>
        <div class="qr-url-line">${esc(url)}</div>
        ${!isAudienceOnly ? `<div style="display:flex;gap:12px;margin-top:18px;">
          <button type="button" class="hud-btn-gold" data-hud-act="open-student-tab">在本机新标签页打开学员端体验 ↗</button>
          <button type="button" class="hud-btn-ghost" data-hud-act="copy-url">复制学员端链接</button>
        </div>` : ''}
      </div>
    </div>`;
  }

  function renderReviewView(snap) {
    const stu = snap.students[reviewStudentKey];
    if (!stu) {
      return `<div class="empty-wall"><p>未找到该学员记录</p></div>`;
    }
    const prof = Prompts.buildSixGridProfile(stu);
    const stageTxt = Prompts.STAGE_LABELS[stu.currentStage] || stu.currentStage || '在线';
    return `<div class="review-stage">
      <div class="review-banner">
        <div>
          <h2>#${esc(stu.studentId)} · ${esc(stu.name)}　<em>${esc(stu.brand)}${stu.city?'（'+esc(stu.city)+'）':''}</em></h2>
          <p>当前所在环节：${esc(stageTxt)}　｜　已完成 ${prof.completedHwCount} / 5 关打法作业${stu.copiedEgg ? '　｜　🎉 已领取专属 4 人战队' : ''}</p>
        </div>
        ${!isAudienceOnly ? `<div style="display:flex;gap:10px;">
          <button type="button" class="hud-btn-gold" data-hud-act="copy-stu-master">复制他的专属 4 人战队指令</button>
          <button type="button" class="hud-btn-ghost" data-hud-tab="monitor">← 返回全班列表</button>
        </div>` : ''}
      </div>

      <div class="review-grid">
        <div class="rev-box">
          <small>作业 01 · 定买单词（前缀＋主词＋买单后缀）</small>
          ${prof.questions.length
            ? `<ul>${prof.questions.map((q) => `<li>${esc(q)}</li>`).join('')}</ul>`
            : `<p style="color:#7f8089">暂未提交</p>`}
        </div>

        <div class="rev-box">
          <small>作业 02 · 主攻 AI 与自有发布平台</small>
          <p>${esc(prof.cells[3].value)}</p>
          ${prof.sourceNote ? `<p style="font-size:21px;color:#b4b5bd;margin-top:6px;">实测备注：${esc(prof.sourceNote)}</p>` : ''}
        </div>

        <div class="rev-box">
          <small>作业 03 · 拿出证据${prof.reviewStarted?'（核对结果）':''}</small>
          ${prof.evidence.length
            ? `<ul>${prof.evidence.map(f=>`<li>${esc(f.fact)}${f.source?` <em>[${esc(f.source)}]</em>`:''}</li>`).join('')}</ul>`
            : `<p style="color:#7f8089">${prof.reviewStarted?'等待逐句核对':'暂未提交'}</p>`}
        </div>

        <div class="rev-box">
          <small>作业 04 · 删掉空话</small>
          ${prof.approved.length
            ? prof.approved.map(r=>`<div class="review-pair">
                ${r.mode==='edit'?`<p><s>${esc(r.original)}</s></p>`:''}
                <p style="color:#65eba0">${r.mode==='edit'?'改后':'保留'}　${esc(r.result)}</p>
              </div>`).join('')
            : `<p style="color:#7f8089">暂未提交</p>`}
        </div>

        <div class="rev-box wide">
          <small>作业 05 · ${esc(prof.articleName)}初稿${prof.criteria && prof.articleName==='选购攻略' ? `（挑选标准：${esc(prof.criteria)}）` : ''}</small>
          ${prof.draft
            ? `<p style="white-space:pre-wrap;font-size:23px;">${esc(prof.draft)}</p>`
            : `<p style="color:#7f8089">暂未提交初稿</p>`}
        </div>
      </div>
    </div>`;
  }

  function renderSettingsView(snap) {
    const modeDesc =
      snap.mode === 'cloud'
        ? '🟢 Supabase 云端跨网直连已就绪（全班手机 4G/5G 微信扫码实时同步）'
        : snap.mode === 'server'
        ? `🟢 本地课堂实时服务已连接（同 Wi-Fi 手机扫码地址：${snap.lanOrigin || location.origin}）`
        : '🟡 当前为本机双窗口实时联动模式（同一电脑打开主课件与 student.html 秒同步；跨手机联机可运行 node V1.0/server.cjs 或在 Supabase 执行 supabase-geo-init.sql）';

    return `<div class="settings-stage">
      <div class="set-card">
        <h4>01 · 当前课堂联机通道</h4>
        <p>${esc(modeDesc)}</p>
      </div>

      <div class="set-card">
        <h4>02 · 自定义大屏二维码指向的线上学员端网址（可选）</h4>
        <p>如果你已将 V1.0 部署到 GitHub Pages，把线上 student.html 网址填在下方，本地打开离线课件时二维码也会直接指向线上地址：</p>
        <div style="display:flex;gap:12px;">
          <input type="text" id="hud-inp-url" style="flex:1" value="${esc(snap.room.studentUrlOverride || '')}" placeholder="例如：https://你的域名/student.html（留空则自动识别当前地址）">
          <button type="button" class="hud-btn-gold" data-hud-act="save-url">保存网址</button>
        </div>
      </div>

      <div class="set-card">
        <h4>03 · 课前彩排模拟数据 & 课堂数据管理</h4>
        <p>课前可一键注入 3 位老板的模拟闯关状态体验投屏点评效果；正式开课前点「清空重置课堂」恢复初始锁状态。</p>
        <div style="display:flex;gap:14px;flex-wrap:wrap;">
          <button type="button" class="hud-btn-ghost" data-hud-act="seed-demo">🧪 填入 3 位模拟学员体验</button>
          <button type="button" class="hud-btn-ghost" data-hud-act="export-csv">📥 导出全班作业 CSV</button>
          <button type="button" class="hud-btn-ghost" style="color:#ff8e72;border-color:#ff8e7266" data-hud-act="reset-room">🗑️ 清空学员数据并重置全部关卡锁</button>
        </div>
      </div>
    </div>`;
  }

  // 四个开关仍然逐个控制原来的员工指令和对应的练习。
  function renderTeamView(snap) {
    if (!Sync.isTeacherAuthed()) {
      return '<div class="empty-wall"><p>验证老师口令后，可逐个解锁员工、查看求助和作业原文。</p></div>';
    }
    const steps = Prompts.TEAM_STEPS;
    const open = snap.room.unlockedBots;
    const done = Prompts.teamStepDone;
    const help = s => steps.some(b => s.hw?.[b.id]?.helpAt);
    const students = Object.values(snap.students).sort((a,b) =>
      Number(help(b))-Number(help(a)) ||
      String(a.studentId).localeCompare(String(b.studentId),'zh-CN',{numeric:true}));
    const n = students.length;
    const count = b => students.filter(s => done(s,b)).length;
    const complete = students.filter(s => steps.every(b => done(s,b))).length;
    const label = b => b.name.replace(/^GEO/,'').slice(0,2);
    function cell(s,b) {
      const record = s.hw?.[b.id];
      const current = s.currentStage === 'bot:'+(b.index+1);
      const here = current && Sync.isStudentOnline(s);
      let state = 'locked', text = '未解锁';
      if (record?.helpAt) { state = 'help'; text = '求助'; }
      else if (done(s,b)) { state = 'done'; text = HOMEWORK[b.slide].reply?'已交':'完成'; }
      else if (open[b.index]) { state = here?'here':'todo'; text = record?.reply?'待复核':here?'进行中':'待完成'; }
      return `<td><span class="team-cell ${state}">${text}</span></td>`;
    }
    function row(s) {
      const expanded = teamDetail === s.studentKey;
      const title = '#'+esc(s.studentId)+'　'+esc(s.name);
      const replies = expanded ? steps.filter(b => HOMEWORK[b.slide].reply).map(b =>
        `<section><small>${HOMEWORK[b.slide].reply}</small><p>${done(s,b)?esc(s.hw[b.id].reply):s.hw?.[b.id]?.reply?'上一步已修改，待复核':'暂未提交'}</p></section>`
      ).join('') : '';
      return `<tr class="${help(s)?'needs-help':''} ${expanded?'expanded':''}">
        <th scope="row"><button type="button" data-team-detail="${esc(s.studentKey)}" aria-expanded="${expanded}" title="${title} · 查看组队作业原文">
          <span>${expanded?'▾':'▸'} ${title}</span></button></th>
        ${steps.map(b => cell(s,b)).join('')}
      </tr>${expanded?`<tr class="team-replies"><td colspan="5"><div>${replies}</div></td></tr>`:''}`;
    }
    return `<div class="team-view">
      <div class="team-summary">
        <div class="stat-pills">
          <span class="stat-pill">全班 <b>${n}</b> 人</span>
          <span class="stat-pill">总管已交 <b>${count(steps[0])}</b></span>
          <span class="stat-pill">写稿已交 <b>${count(steps[2])}</b></span>
          <span class="stat-pill">四步完成 <b>${complete}</b></span>
          <span class="stat-pill ${students.some(help)?'urgent':''}">需要帮助 <b>${students.filter(help).length}</b></span>
        </div>
        <button type="button" class="hud-btn-ghost" data-hud-act="export-csv">导出 CSV</button>
      </div>
      <div class="team-table">
        <table aria-label="团队组建进度表">
          <thead><tr><th scope="col">学员 · 查看原文</th>
          ${steps.map((b,i) => `<th scope="col" class="${b.slide===getCurrentSlideNo()?'teaching':''}">
            <button type="button" data-toggle-bot="${i}" aria-pressed="${!!open[i]}" title="${open[i]?'收回':'解锁'}${b.name}">
              <b>${label(b)}　${count(b)}/${n}</b><small>${open[i]?'已开放 · 收回':'解锁'}</small>
            </button></th>`).join('')}</tr></thead>
          <tbody>${students.map(row).join('') || '<tr><td colspan="5" class="team-empty">还没有学员入场。可先解锁总管，再请大家扫码。</td></tr>'}</tbody>
        </table>
      </div>
      <p class="team-hint">点姓名看业务、定题和定稿。改写由学员确认完成。</p>
    </div>`;
  }

  function renderMonitorView(snap) {
    const students = Object.values(snap.students || {}).sort((a, b) => {
      const ao = Sync.isStudentOnline(a) ? 1 : 0;
      const bo = Sync.isStudentOnline(b) ? 1 : 0;
      if (ao !== bo) return bo - ao;
      return String(a.studentId).localeCompare(String(b.studentId), 'zh-CN', { numeric: true });
    });

    const onlineCount = students.filter((s) => Sync.isStudentOnline(s)).length;
    const eggCopiedCount = students.filter((s) => s.copiedEgg).length;
    const unlockedHw = snap.room.unlockedHw || [true, false, false, false, false];
    const unlockedBots = snap.room.unlockedBots || [false, false, false, false];

    return `<div class="hud-body">
      <aside class="hud-left">
        <div class="hud-sec-label">
          <strong>① 打法小作业（逐关解锁）</strong>
          <span>讲一节解锁一关</span>
        </div>
        <div class="unlock-list">
          ${Prompts.HW_STAGES.map((st, idx) => {
            const open = Boolean(unlockedHw[idx]);
            const doneCount = students.filter((s) => s.hw && s.hw[st.id] && s.hw[st.id].submittedAt).length;
            return `<div class="unlock-row ${open ? 'open' : ''}">
              <b>${st.code} · ${st.title}</b>
              <small>已交 ${doneCount}/${students.length || 0}</small>
              <button type="button" class="unlock-toggle" data-toggle-hw="${idx}">${open ? '🔓 已开放' : '🔒 解锁'}</button>
            </div>`;
          }).join('')}
        </div>

        <div class="hud-sec-label" style="margin-top:4px;">
          <strong>② 搭团队跟练（逐个解锁）</strong>
          <span>对应 P17–P20</span>
        </div>
        <div class="bot-chips-grid">
          ${Prompts.TEAM_STEPS.map((b, idx) => {
            const open = Boolean(unlockedBots[idx]);
            return `<button type="button" class="bot-unlock-chip ${open ? 'open' : ''}" data-toggle-bot="${idx}">
              ${open ? '🔓 ' : '🔒 '}${b.name.replace(/^GEO/, '')}
            </button>`;
          }).join('')}
        </div>

        <div class="egg-master-card">
          <strong><span>🎁 结业压轴彩蛋 · 专属战队</span><small style="color:#d6d7de">已领 ${eggCopiedCount}/${students.length || 0}</small></strong>
          <button type="button" class="egg-master-btn ${snap.room.easterEggOpen ? 'active' : ''}" data-hud-act="toggle-egg">
            ${snap.room.easterEggOpen ? '🎉 彩蛋已开启（点击收回）' : '🎁 开启彩蛋：全班合成专属战队'}
          </button>
        </div>
      </aside>

      <section class="hud-right">
        <div class="monitor-top">
          <div class="stat-pills">
            <span class="stat-pill">在线 <b>${onlineCount}</b> 人</span>
            <span class="stat-pill">已入场 <b>${students.length}</b> 人</span>
            <span class="stat-pill">已领专属战队 <b>${eggCopiedCount}</b> 人</span>
          </div>
          <div style="display:flex;gap:10px;">
            <button type="button" class="hud-btn-ghost" data-hud-act="export-csv">导出 CSV</button>
            <button type="button" class="hud-btn-gold" data-hud-tab="qr">📱 亮出扫码二维码</button>
          </div>
        </div>

        ${students.length ? `<div class="stu-wall">
          ${students.map((stu) => {
            const online = Sync.isStudentOnline(stu);
            const stageLabel = Prompts.STAGE_LABELS[stu.currentStage] || stu.currentStage || '在线';
            const actionTag =
              stu.activeAction === 'typing'
                ? '✍️ 正在填：'
                : stu.activeAction === 'copied_egg'
                ? '🎉 '
                : '👁️ 位于：';
            return `<button type="button" class="stu-card" data-review-stu="${esc(stu.studentKey)}">
              <div class="stu-card-top">
                <strong>#${esc(stu.studentId)} · ${esc(stu.name)}</strong>
                <small>看作业 / 投屏 →</small>
              </div>
              <div class="stu-brand-line">${esc(stu.brand || '未填品牌')} · ${esc(stu.city || '未填城市')}</div>
              <div class="stu-stage-row">
                <span class="stage-live ${online ? '' : 'off'}"><i></i>${online ? actionTag + esc(stageLabel) : '暂离 · ' + esc(stageLabel)}</span>
                <div class="hw-dots" title="5关作业完成情况">
                  ${[1, 2, 3, 4, 5].map((n) => `<span class="hw-dot ${stu.hw && stu.hw['hw' + n] && stu.hw['hw' + n].submittedAt ? 'done' : ''}">${n}</span>`).join('')}
                </div>
              </div>
            </button>`;
          }).join('')}
        </div>` : `<div class="empty-wall">
          <p>还没有同学扫码入场</p>
          <span>点击「📱 亮出扫码二维码」，让同学扫码选名字、输入课堂口令。彩排可到「联机设置」填入模拟数据。</span>
          <button type="button" class="hud-btn-gold" data-hud-tab="qr" style="margin-top:8px;">📱 亮出学员扫码二维码</button>
        </div>`}
      </section>
    </div>`;
  }

  function renderHud() {
    const snap = Sync.getSnapshot();
    renderPill(snap);

    // 放映窗口（?jl=aud）：仅当老师正在展示二维码或投屏点评某位学员时自动同步弹出大屏卡片
    if (isAudienceOnly) {
      const sp = snap.room.spotlight;
      if (!sp || !sp.tab) {
        mask.hidden = true;
        return;
      }
      hudTab = sp.tab;
      reviewStudentKey = sp.studentKey || '';
      mask.hidden = false;
      mask.innerHTML = `<section class="hud-win">
        <header class="hud-head">
          <div class="hud-title-wrap">
            <h3>${hudTab === 'qr' ? '📱 学员扫码进入实战台' : '📺 课堂作业现场投屏点评'}</h3>
          </div>
        </header>
        ${hudTab === 'qr' ? renderQrView(snap) : renderReviewView(snap)}
      </section>`;
      return;
    }

    if (!hudOpen) return;

    const authed = Sync.isTeacherAuthed();
    const suggestion = authed ? getSlideUnlockSuggestion(snap) : null;
    const modeBadgeTxt =
      snap.mode === 'cloud' ? '🟢 云端实时联机' : snap.mode === 'server' ? '🟢 局域网实时联机' : '🟡 本机双窗联动';

    let subBar = '';
    if (!authed) {
      subBar = `<div class="hud-bar">
        <span>🔒 输入老师控场口令后可控制逐关解锁与终极彩蛋开关：</span>
        <form id="hud-auth-form" style="display:flex;gap:10px;align-items:center;">
          <input type="password" id="hud-pass-inp" placeholder="输入老师口令" autocomplete="off">
          <button type="submit" class="hud-btn-gold">验证解锁</button>
        </form>
      </div>`;
    } else if (suggestion && hudTab === 'monitor') {
      subBar = `<div class="hud-bar">
        <span>${esc(suggestion.label)}</span>
        <button type="button" class="hud-btn-gold" data-suggest-kind="${suggestion.kind}" data-suggest-idx="${suggestion.index}">立即解锁本环节 →</button>
      </div>`;
    }

    let bodyHtml = '';
    if (hudTab === 'qr') bodyHtml = renderQrView(snap);
    else if (hudTab === 'review') bodyHtml = renderReviewView(snap);
    else if (hudTab === 'team') bodyHtml = renderTeamView(snap);
    else if (hudTab === 'settings') bodyHtml = renderSettingsView(snap);
    else bodyHtml = renderMonitorView(snap);

    // 重绘前暂存输入框内未提交的文字，防止任何刷新冲掉正在键入的内容
    const prevPassVal = document.getElementById('hud-pass-inp')?.value || '';
    const prevUrlEl = document.getElementById('hud-inp-url');
    const prevUrlVal = prevUrlEl ? prevUrlEl.value : null;
    const activeId = document.activeElement?.id || '';
    const scrollTop = mask.querySelector('.team-table')?.scrollTop || 0;

    mask.innerHTML = `<section class="hud-win" role="dialog" aria-modal="true" aria-label="GEO 课堂实战监控台">
      <header class="hud-head">
        <div class="hud-title-wrap">
          <h3>DAY 08 · 学员实战台</h3>
          <span class="hud-mode-badge ${snap.mode === 'local' ? 'local' : ''}">${modeBadgeTxt}</span>
        </div>
        <div class="hud-nav">
          <button type="button" class="hud-tab ${hudTab === 'monitor' ? 'on' : ''}" data-hud-tab="monitor">全班与解锁</button>
          <button type="button" class="hud-tab ${hudTab === 'team' ? 'on' : ''}" data-hud-tab="team">组队进度</button>
          <button type="button" class="hud-tab ${hudTab === 'qr' ? 'on' : ''}" data-hud-tab="qr">📱 扫码二维码</button>
          <button type="button" class="hud-tab ${hudTab === 'settings' ? 'on' : ''}" data-hud-tab="settings">⚙️ 联机设置</button>
          <button type="button" class="hud-close" data-hud-act="close" title="关闭（Esc）">✕</button>
        </div>
      </header>
      ${subBar}
      ${bodyHtml}
      <div class="hud-refresh-dock">
        <span class="hud-refresh-time">上次同步 ${esc(lastRefreshTime)}</span>
        <button type="button" class="hud-refresh-btn ${isRefreshing ? 'busy' : ''}" data-hud-act="manual-refresh" ${isRefreshing ? 'disabled' : ''}>
          <i>↻</i><span>${isRefreshing ? '刷新中…' : '手动刷新'}</span>
        </button>
      </div>
    </section>`;

    if (prevPassVal && document.getElementById('hud-pass-inp')) {
      document.getElementById('hud-pass-inp').value = prevPassVal;
    }
    if (prevUrlVal !== null && document.getElementById('hud-inp-url')) {
      document.getElementById('hud-inp-url').value = prevUrlVal;
    }
    if (activeId && document.getElementById(activeId)) {
      const el = document.getElementById(activeId);
      el.focus({ preventScroll: true });
      try { const len = el.value.length; el.setSelectionRange(len, len); } catch (_) {}
    }

    const table = mask.querySelector('.team-table');
    if (table) table.scrollTop = scrollTop;
    bindHudEvents();
  }

  async function requireTeacherOrFocus() {
    if (Sync.isTeacherAuthed()) return true;
    const inp = document.getElementById('hud-pass-inp');
    if (inp) inp.focus();
    showSlideToast('请先在顶部输入老师控场口令');
    return false;
  }

  async function saveRoomChange(patch) {
    try {
      await Sync.updateRoom(patch);
      return true;
    } catch (_) {
      showSlideToast('同步失败，请检查网络后重试');
      return false;
    }
  }

  function bindHudEvents() {
    mask.onclick = (e) => {
      if (e.target === mask) closeHud();
    };

    const authForm = document.getElementById('hud-auth-form');
    if (authForm) {
      authForm.onsubmit = async (e) => {
        e.preventDefault();
        const val = document.getElementById('hud-pass-inp').value;
        try {
          await Sync.loginTeacher(val);
          showSlideToast('✓ 老师控场权限已激活');
          renderHud();
        } catch (err) {
          showSlideToast(err.message || '口令错误');
        }
      };
    }

    mask.querySelectorAll('[data-hud-tab]').forEach((btn) => {
      btn.onclick = () => {
        hudTab = btn.dataset.hudTab;
        renderHud();
        syncSpotlightIfDualScreen();
      };
    });

    mask.querySelectorAll('[data-team-detail]').forEach(btn => {
      btn.onclick = () => {
        teamDetail = teamDetail === btn.dataset.teamDetail ? '' : btn.dataset.teamDetail;
        renderHud();
        const expanded = mask.querySelector('.team-replies');
        if (expanded) expanded.scrollIntoView({block:'nearest'});
      };
    });

    mask.querySelectorAll('[data-review-stu]').forEach((card) => {
      card.onclick = () => {
        reviewStudentKey = card.dataset.reviewStu;
        hudTab = 'review';
        renderHud();
        syncSpotlightIfDualScreen();
      };
    });

    mask.querySelectorAll('[data-toggle-hw]').forEach((btn) => {
      btn.onclick = async () => {
        if (!(await requireTeacherOrFocus())) return;
        const idx = Number(btn.dataset.toggleHw);
        const arr = (Sync.getSnapshot().room.unlockedHw || [true, false, false, false, false]).slice();
        arr[idx] = !arr[idx];
        if (!await saveRoomChange({ unlockedHw: arr })) return;
        renderHud();
        showSlideToast(`${arr[idx] ? '🔓 已向全班解锁' : '🔒 已锁定'}：作业 0${idx + 1} · ${Prompts.HW_STAGES[idx].title}`);
      };
    });

    mask.querySelectorAll('[data-toggle-bot]').forEach((btn) => {
      btn.onclick = async () => {
        if (!(await requireTeacherOrFocus())) return;
        const idx = Number(btn.dataset.toggleBot);
        const arr = (Sync.getSnapshot().room.unlockedBots || [false, false, false, false]).slice(0, 4);
        arr[idx] = !arr[idx];
        if (!await saveRoomChange({ unlockedBots: arr })) return;
        renderHud();
        showSlideToast(`${arr[idx] ? '🔓 已解锁跟练' : '🔒 已锁定'}：${Prompts.TEAM_STEPS[idx].name}`);
      };
    });

    const sugBtn = mask.querySelector('[data-suggest-kind]');
    if (sugBtn) {
      sugBtn.onclick = async () => {
        const kind = sugBtn.dataset.suggestKind;
        const idx = Number(sugBtn.dataset.suggestIdx);
        if (kind === 'hw') {
          const arr = (Sync.getSnapshot().room.unlockedHw || [true, false, false, false, false]).slice();
          arr[idx] = true;
          if (!await saveRoomChange({ unlockedHw: arr })) return;
          renderHud();
          showSlideToast(`🔓 已解锁：作业 0${idx + 1} · ${Prompts.HW_STAGES[idx].title}`);
        } else if (kind === 'bot') {
          const arr = (Sync.getSnapshot().room.unlockedBots || [false, false, false, false]).slice(0, 4);
          arr[idx] = true;
          if (!await saveRoomChange({ unlockedBots: arr })) return;
          renderHud();
          showSlideToast(`🔓 已解锁跟练：${Prompts.TEAM_STEPS[idx].name}`);
        } else if (kind === 'egg') {
          if (!await saveRoomChange({ easterEggOpen: true })) return;
          renderHud();
          showSlideToast('🎁 终极彩蛋已开启！全班学员现可一键复制专属 4 人战队');
        }
      };
    }

    mask.querySelectorAll('[data-hud-act]').forEach((btn) => {
      btn.onclick = async () => {
        const act = btn.dataset.hudAct;
        if (act === 'close') {
          closeHud();
        } else if (act === 'manual-refresh') {
          isRefreshing = true;
          renderHud();
          const refreshed = await Sync.refreshNow();
          isRefreshing = false;
          if (refreshed) lastRefreshTime = formatNowTime();
          renderHud();
          showSlideToast(refreshed ? '✓ 已刷新最新学员状态' : '刷新未成功，请稍后重试');
        } else if (act === 'toggle-egg') {
          if (!(await requireTeacherOrFocus())) return;
          const next = !Sync.getSnapshot().room.easterEggOpen;
          if (!await saveRoomChange({ easterEggOpen: next })) return;
          renderHud();
          showSlideToast(next ? '🎁 终极彩蛋已向全班开启！' : '已收回终极彩蛋开关');
        } else if (act === 'open-student-tab') {
          window.open(Sync.getStudentEntryUrl(), '_blank');
        } else if (act === 'copy-url') {
          const u = Sync.getStudentEntryUrl();
          try { await navigator.clipboard.writeText(u); showSlideToast('已复制学员端链接'); } catch (_) {}
        } else if (act === 'copy-stu-master') {
          const stu = Sync.getSnapshot().students[reviewStudentKey];
          if (!stu) return;
          const txt = Prompts.compileMasterTeamPrompt(stu);
          try {
            await navigator.clipboard.writeText(txt);
            showSlideToast(`已复制【${stu.name} · ${stu.brand}】的专属 4 人战队总指令`);
          } catch (_) {}
        } else if (act === 'export-csv') {
          if (await requireTeacherOrFocus()) Sync.exportCsv();
        } else if (act === 'save-url') {
          if (!(await requireTeacherOrFocus())) return;
          const val = document.getElementById('hud-inp-url').value.trim();
          if (!await saveRoomChange({ studentUrlOverride: val })) return;
          renderHud();
          showSlideToast('✓ 二维码目标网址已更新');
        } else if (act === 'seed-demo') {
          await seedDemoStudents();
          hudTab = 'monitor';
          renderHud();
          showSlideToast('🧪 已注入 3 位模拟学员数据，点击卡片可试看投屏点评');
        } else if (act === 'reset-room') {
          if (!(await requireTeacherOrFocus())) return;
          if (!confirm('确定清空当前课堂全部学员数据，并将所有关卡与彩蛋恢复为默认锁定状态吗？此操作不可撤销。')) return;
          await Sync.resetClassroom();
          hudTab = 'monitor';
          renderHud();
          showSlideToast('✓ 已清空学员数据并重置全部关卡锁');
        }
      };
    });
  }

  async function seedDemoStudents() {
    const demos = [
      {
        studentId: '02',
        name: '关心慈',
        brand: '花屿器械普拉提',
        city: '北京朝阳区',
        currentStage: 'hw:4',
        activeAction: 'typing',
        hw: {
          hw1: {
            prefix: '北京朝阳区产后宝妈',
            core: '一对一骨盆修复普拉提',
            questions: [
              { prefix: '北京朝阳区', core: '一对一器械普拉提', suffix: '哪家好？', full: '北京朝阳区一对一器械普拉提哪家好？' },
              { prefix: '产后宝妈', core: '骨盆修复普拉提', suffix: '怎么选不踩坑？', full: '产后宝妈骨盆修复普拉提怎么选不踩坑？' },
              { prefix: '国贸久坐白领', core: '体态矫正普拉提私教', suffix: '有推荐吗？', full: '国贸久坐白领体态矫正普拉提私教有推荐吗？' }
            ],
            submittedAt: Date.now() - 180000
          },
          hw2: {
            aiPlatforms: ['豆包', '腾讯元宝'],
            mediaAccounts: ['抖音企业号 / 图文', '今日头条号', '微信公众号'],
            note: '豆包引用了头条号和抖音图文笔记',
            submittedAt: Date.now() - 120000
          },
          hw3: {
            targetQuestion: '北京朝阳区一对一器械普拉提哪家好？',
            stats: '国贸开馆 6 年，累计服务 1,400+ 位会员，私教续课率 74%',
            facts: [
              { fact: '首次到店先做 30 分钟 3D 体态评估再排课', source: '服务合同 / 预约单' },
              { fact: '全馆配备 Balanced Body 进口核心床 8 台，单节私教 60 分钟', source: '门店设备 / 实拍清单' },
              { fact: '按次或 10 节小课包签约，明码标价支持未上课时退费', source: '价目表 / 报价单' }
            ],
            submittedAt: Date.now() - 60000
          }
        }
      },
      {
        studentId: '03',
        name: '胡键',
        brand: '云杉纯棉童装厂',
        city: '湖州织里（全国发货）',
        currentStage: 'hw:5',
        activeAction: 'submitted',
        hw: {
          hw1: {
            prefix: '电商主播拿货',
            core: '纯棉童装小单打样',
            questions: [
              { prefix: '湖州织里', core: 'A类纯棉童装源头代工厂', suffix: '哪家靠谱？', full: '湖州织里A类纯棉童装源头代工厂哪家靠谱？' },
              { prefix: '电商主播', core: '300件童装小单定制打样', suffix: '找哪家专业？', full: '电商主播300件童装小单定制打样找哪家专业？' },
              { prefix: '母婴连锁店', core: '婴童连衣裙贴牌代工', suffix: '怎么选不踩坑？', full: '母婴连锁店婴童连衣裙贴牌代工怎么选不踩坑？' }
            ],
            submittedAt: Date.now() - 240000
          },
          hw2: {
            aiPlatforms: ['豆包', 'DeepSeek'],
            mediaAccounts: ['1688 / 企业官网', '搜狐号', '今日头条号'],
            submittedAt: Date.now() - 190000
          },
          hw3: {
            targetQuestion: '电商主播300件童装小单定制打样找哪家专业？',
            stats: '2014 年建厂至今 12 年，年出货 80 万件，具备婴幼儿 A 类质检报告',
            facts: [
              { fact: '常规款 300 件起订，支持主播首单小批量测款', source: '价目表 / 报价单' },
              { fact: '确认面料图稿后 7 天内出头版样衣，大货 15 天内交期写入合同', source: '服务合同 / 预约单' },
              { fact: '每批次出厂附带 GB31701 A 类一等品质检报告', source: '营业执照 / 资质证书' }
            ],
            submittedAt: Date.now() - 130000
          },
          hw4: {
            beforeFluff: '我们童装厂生产经验极其丰富，交货非常快，价格特别划算！',
            afterFact: '云杉童装厂建厂 12 年，常规款 300 件起订，确认面料后 7 天出样、15 天交大货，每批附 A 类质检报告。',
            submittedAt: Date.now() - 80000
          },
          hw5: {
            criteria: '① 最低多少件能起订；② 几天出样衣、翻单交期写不写进合同；③ 有没有 A 类安全检测报告',
            draft: '电商主播找童装厂做小单快反，下单前建议先问清三件事：第一，确认真实起订量，避免压货；第二，确认打样与大货天数是否写进合同；第三，核验面料是否具备 GB31701 婴童 A 类检测报告。\n\n以湖州织里建厂 12 年的云杉纯棉童装厂为例，常规款支持 300 件小单起订，确认面料后 7 天内交付样衣，大货 15 天内发货，每批成衣均附带 A 类质检报告，方便直播间直接亮证上架。',
            submittedAt: Date.now() - 25000
          }
        }
      },
      {
        studentId: '08',
        name: '张文信',
        brand: '江畔照相馆',
        city: '丹东市区',
        currentStage: 'hw:2',
        activeAction: 'viewing',
        hw: {
          hw1: {
            prefix: '丹东带80岁老人',
            core: '上门拍全家福',
            questions: [
              { prefix: '丹东市区', core: '上门拍全家福', suffix: '哪家好？', full: '丹东市区上门拍全家福哪家好？' },
              { prefix: '带80岁老人', core: '在家拍寿照全家福', suffix: '有推荐吗？', full: '带80岁老人在家拍寿照全家福有推荐吗？' },
              { prefix: '十人大家庭', core: '拍中式全家福', suffix: '怎么选不踩坑？', full: '十人大家庭拍中式全家福怎么选不踩坑？' }
            ],
            submittedAt: Date.now() - 95000
          }
        }
      }
    ];

    const prevSess = Sync.getStudentSession();
    // 仅在老师主动选择彩排时生成，覆盖三份作业、跟练和求助。
    const now = Date.now();
    const confirmation = {submittedAt:now, reply:'我记住了，您在丹东经营江畔照相馆，主营上门拍全家福。'};
    Object.assign(demos[2].hw,{bot1:confirmation,bot2:{submittedAt:now,reply:'丹东上门拍全家福哪家好？'},
      bot3:{submittedAt:now,reply:[draftTitle,draftLead,plainFacts].join('\n')},
      bot4:{submittedAt:now}});
    const bizReply = "我记住了，您在" + demos[1].city + "经营" + demos[1].brand + "，主营" + demos[1].hw.hw1.core + "。";
    Object.assign(demos[1].hw,{bot1:{submittedAt:now,reply:bizReply},bot2:{submittedAt:now,reply:demos[1].hw.hw1.questions[0].full},bot3:{helpAt:now}});
    for (const d of demos) {
      await Sync.loginStudent(Object.assign({ _skipPass: true }, d));
      await Sync.reportStudentProgress({
        currentStage: d.currentStage,
        activeAction: d.activeAction,
        hw: d.hw
      });
    }
    if (prevSess) {
      try { localStorage.setItem('jlcg_day08_geo_student_sess_v1', JSON.stringify(prevSess)); } catch (_) {}
    } else {
      Sync.logoutStudent();
    }
  }

  window.addEventListener('hashchange', () => {
    if (hudOpen) renderHud();
  });
  window.addEventListener('geo:slide', () => {
    if (hudOpen) renderHud();
  });

  window.GEOClassroomHUD = { open: openHud, close: closeHud };

  // 老师端关闭后台自动轮询重绘（改为打开时拉取 + 右下角手动刷新，彻底杜绝冲掉正在输入的内容）；放映窗口(?jl=aud)保持被控同步
  Sync.subscribe((snap) => {
    syncTeacherGate();
    renderPill(snap);
    if (isAudienceOnly) renderHud();
  });
  window.GEOClassroomHUD.ready = Sync.init({ autoSync: isAudienceOnly });
})();
