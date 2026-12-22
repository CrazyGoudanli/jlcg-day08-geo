// 九炼成钢 DAY 08 · GEO 流量实战 · 全网跨设备实时同步引擎
// 自动优先级：① 本地 Node 实时服务 (/api/geo/events) -> ② Supabase 独立表 (geo_*) -> ③ Supabase 共享云端命名空间通道 (免建表即开即用，支持 4G/5G/异网电脑实时同步) -> ④ 本机离线双窗兜底
(function (global) {
  'use strict';

  const CFG = global.GEO_CLASS_CONFIG || {};
  const ROOM_ID = String(CFG.roomId || 'day08-geo-2026').replace(/[^a-zA-Z0-9_-]/g, '_');

  // 共享云通道命名空间前缀（与 Day 09 01~14 学员 ID 完全隔离，互不干扰）
  const SHARED_HOST_ROOM = 'day09-2026';
  const SHARED_PREFIX = `geo__${ROOM_ID}__`;
  const SHARED_ROOM_KEY = `${SHARED_PREFIX}room`;
  const SHARED_STU_PREFIX = `${SHARED_PREFIX}stu__`;

  const LS_STATE_KEY = 'jlcg_day08_geo_state_v1';
  const LS_TEACHER_KEY = 'jlcg_day08_geo_teacher_pass_v1';
  const LS_STUDENT_KEY = 'jlcg_day08_geo_student_sess_v1';
  const BC_NAME = 'jlcg_day08_geo_bc_v1';

  const DEFAULT_TEACHER_HASH =
    CFG.teacherPasscodeHash || 'ea61a04ad4f9efbc88479348bb8cbe7923f33a9bf78abb3f87c341f249574100';
  const DEFAULT_STUDENT_HASH =
    CFG.studentPasscodeHash || 'de39ced1a6371f33cdfc476880ff78e0321c9af31b0a9ab7de0cd2311358dbf3';
  const DEFAULT_STUDENT_PASSCODE = String(CFG.defaultStudentPasscode || 'qieman1224');

  // ==================== 纯原生 SHA-256（兼容 https / http / file://） ====================
  function sha256Hex(asciiStr) {
    const bytes = new TextEncoder().encode(String(asciiStr));
    const K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    const H = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ];
    const bitLen = bytes.length * 8;
    const totalLen = (((bytes.length + 9 + 63) >> 6) << 6);
    const buf = new Uint8Array(totalLen);
    buf.set(bytes);
    buf[bytes.length] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(totalLen - 8, Math.floor(bitLen / 0x100000000), false);
    view.setUint32(totalLen - 4, bitLen >>> 0, false);
    const W = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let off = 0; off < totalLen; off += 64) {
      for (let i = 0; i < 16; i++) W[i] = view.getUint32(off + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
        const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0;
      H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0;
      H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    return H.map((v) => v.toString(16).padStart(8, '0')).join('');
  }

  function normalizeBots(arr) {
    return Array.from({ length: 4 }, (_, i) => Boolean(Array.isArray(arr) && arr[i]));
  }

  function defaultRoom() {
    return {
      roomId: ROOM_ID,
      unlockedHw: [true, false, false, false, false],
      unlockedBots: [false, false, false, false],
      easterEggOpen: false,
      spotlight: null,
      studentUrlOverride: '',
      updatedAt: Date.now()
    };
  }

  function mergeRoom(raw) {
    const merged = Object.assign(defaultRoom(), raw || {});
    merged.unlockedBots = normalizeBots(merged.unlockedBots);
    return merged;
  }

  function loadLocalSnapshot() {
    try {
      const raw = localStorage.getItem(LS_STATE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          mode: 'local',
          connected: true,
          lanOrigin: '',
          cloudHint: '',
          room: mergeRoom(parsed.room),
          students: parsed.students || {}
        };
      }
    } catch (_) {}
    return {
      mode: 'local',
      connected: true,
      lanOrigin: '',
      cloudHint: '',
      room: defaultRoom(),
      students: {}
    };
  }

  const snapshot = loadLocalSnapshot();
  // 首次云端拉取会替换整个快照。只保留本机旧档案中的品牌、城市作兜底。
  const savedProfiles = new Map(Object.entries(snapshot.students).map(([key,s]) =>
    [key, {brand:s.brand, city:s.city, name:s.name}]));
  const DEMO_KEY = 'demo_photo';
  const DEMO_SESSION = 'jlcg_day08_photo_demo';
  let demoRecord = null;
  const listeners = new Set();
  let bc = null;
  let transport = 'local'; // 'server' | 'supabase' | 'supabase_shared' | 'local'
  let sse = null;
  let sbWs = null;
  let wsHeartbeat = null;
  let pollTimer = null;
  let isPulling = false;
  let studentWrites = Promise.resolve();
  let studentVersion = 0;
  let autoSync = true;

  try {
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(BC_NAME);
      bc.onmessage = (ev) => {
        if (!ev.data) return;
        if (ev.data.type === 'geo-local-sync') {
          if (transport === 'local') {
            const next = loadLocalSnapshot();
            snapshot.room = next.room;
            snapshot.students = next.students;
            notify();
          } else if (autoSync && (transport === 'supabase' || transport === 'supabase_shared')) {
            pullActiveCloud();
          }
        }
      };
    }
  } catch (_) {}

  global.addEventListener('storage', (ev) => {
    if (ev.key === LS_STATE_KEY && transport === 'local') {
      const next = loadLocalSnapshot();
      snapshot.room = next.room;
      snapshot.students = next.students;
      notify();
    }
  });

  function persistLocalAndBroadcast(broadcast = true) {
    try {
      localStorage.setItem(
        LS_STATE_KEY,
        JSON.stringify({ room: snapshot.room, students: snapshot.students })
      );
    } catch (_) {}
    if (broadcast && bc) {
      try { bc.postMessage({ type: 'geo-local-sync', ts: Date.now() }); } catch (_) {}
    }
  }

  function notify() {
    listeners.forEach((fn) => {
      try { fn(snapshot); } catch (e) { console.error('[GEOSync listener]', e); }
    });
  }

  // ==================== 老师权限校验 ====================
  function getTeacherPass() {
    try { return localStorage.getItem(LS_TEACHER_KEY) || ''; } catch (_) { return ''; }
  }

  function isTeacherAuthed() {
    const p = getTeacherPass();
    return Boolean(p && sha256Hex(p) === DEFAULT_TEACHER_HASH);
  }

  async function loginTeacher(pass) {
    const cleanPass = String(pass || '').trim();
    if (!cleanPass || sha256Hex(cleanPass) !== DEFAULT_TEACHER_HASH) {
      throw new Error('老师口令错误');
    }
    try { localStorage.setItem(LS_TEACHER_KEY, cleanPass); } catch (_) {}
    if (transport === 'supabase') {
      await ensureSupabaseRoomRow(cleanPass).catch(() => {});
    }
    notify();
    return true;
  }

  function logoutTeacher() {
    try { localStorage.removeItem(LS_TEACHER_KEY); } catch (_) {}
    notify();
  }

  // ==================== 学员会话与学号标准化 ====================
  function makeStudentKey(studentId, name) {
    const idClean = String(studentId || '').trim().toUpperCase().replace(/[^A-Z0-9\u4e00-\u9fa5_-]/g, '');
    if (idClean) return 'id_' + idClean;
    return 'nm_' + String(name || '').trim().replace(/\s+/g, '');
  }

  function isStudentPassValid(pass) {
    const cleanPass = String(pass || '').trim();
    return Boolean(cleanPass && sha256Hex(cleanPass) === DEFAULT_STUDENT_HASH);
  }

  function getStudentPasscode() {
    return DEFAULT_STUDENT_PASSCODE;
  }

  function getStudentSession() {
    try {
      const sample = document.getElementById('auth-view') && sessionStorage.getItem(DEMO_SESSION);
      const raw = sample || localStorage.getItem(LS_STUDENT_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.passHash !== DEFAULT_STUDENT_HASH) return null;
      if (parsed.studentKey===DEMO_KEY) {
        if (!demoRecord) demoRecord=JSON.parse(sessionStorage.getItem(DEMO_SESSION+'_record') || 'null');
        return demoRecord ? parsed : null;
      }
      const latest=snapshot.students[parsed.studentKey];
      if (latest) {
        parsed.brand=latest.brand || parsed.brand;
        parsed.city=latest.city ?? parsed.city;
      }
      return parsed;
    } catch (_) {
      return null;
    }
  }

  async function loginStudent(info) {
    const studentId = String(info.studentId || '').trim();
    const demo = info.demo === true;
    const card = GEO_ROSTER.find(s=>s.id===studentId);
    const name = card?.name || String(info.name || '').trim();
    const standardKey = makeStudentKey(studentId, name);
    // 曾经手填“8”的本人继续沿用原记录，避免产生第二份作业。
    const oldKey = makeStudentKey(studentId.replace(/^0/,''),name);
    const legacy = snapshot.students[oldKey] || savedProfiles.get(oldKey);
    const studentKey = demo ? DEMO_KEY :
      card && !snapshot.students[standardKey] && legacy?.name===name ? oldKey : standardKey;
    const passOk = info._skipPass || (info.passcode != null
      ? isStudentPassValid(info.passcode)
      : getStudentSession()?.studentKey===studentKey);
    if (!passOk) throw new Error('课堂口令错误，请核对大屏上的口令');
    if (!studentId || !name) throw new Error('请先选择自己的名字');

    const existing = (demo ? demoRecord : snapshot.students[studentKey]) || {};
    const cached = savedProfiles.get(studentKey);
    const brand = String(info.brand ?? (existing.brand || cached?.brand || '')).trim() || card?.industry || '';
    const city = String(info.city ?? (existing.city || cached?.city || '')).trim();
    const sess = { studentKey, studentId, name, brand, city, passHash: DEFAULT_STUDENT_HASH, loginAt: Date.now() };
    const saved = await upsertStudent({
      studentKey,
      studentId,
      name,
      brand,
      city,
      currentStage: existing.currentStage || 'hw:1',
      activeAction: 'viewing',
      copiedEgg: Boolean(existing.copiedEgg),
      hw: existing.hw || {}
    });
    if (!saved) throw new Error('未能连接课堂，请检查网络后重新进入');
    if (demo) sessionStorage.setItem(DEMO_SESSION,JSON.stringify(sess));
    else localStorage.setItem(LS_STUDENT_KEY, JSON.stringify(sess));
    return sess;
  }

  function logoutStudent() {
    sessionStorage.removeItem(DEMO_SESSION);
    sessionStorage.removeItem(DEMO_SESSION+'_record');
    demoRecord=null;
    try { localStorage.removeItem(LS_STUDENT_KEY); } catch (_) {}
    notify();
  }

  function isStudentOnline(stu) {
    if (!stu || !stu.lastSeenAt) return false;
    return Date.now() - Number(stu.lastSeenAt) < 45000;
  }

  // ==================== 通道 1：本地 Node 实时服务器 (/api/geo/*) ====================
  async function tryConnectLocalServer() {
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return false;
    // GitHub Pages 等静态域名无需探测本地 /api/geo/state
    if (/github\.io$/i.test(location.hostname)) return false;
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 900);
      const res = await fetch('/api/geo/state', { signal: ctrl.signal, cache: 'no-store' });
      clearTimeout(timer);
      if (!res.ok) return false;
      const data = await res.json();
      if (!data || !data.ok || !data.state) return false;

      transport = 'server';
      snapshot.mode = 'server';
      snapshot.connected = true;
      snapshot.lanOrigin = data.lanOrigin || '';
      snapshot.room = mergeRoom(data.state.room);
      snapshot.students = data.state.students || {};
      persistLocalAndBroadcast();
      notify();

      sse = new EventSource('/api/geo/events');
      sse.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
          if (msg.state) {
            snapshot.connected = true;
            if (msg.lanOrigin) snapshot.lanOrigin = msg.lanOrigin;
            snapshot.room = mergeRoom(msg.state.room);
            snapshot.students = msg.state.students || {};
            persistLocalAndBroadcast();
            notify();
          }
        } catch (_) {}
      };
      sse.onerror = () => {
        snapshot.connected = false;
        notify();
      };
      return true;
    } catch (_) {
      return false;
    }
  }

  // ==================== 通道 2 & 3：Supabase 云端跨网直连 ====================
  function hasSupabaseConfig() {
    return Boolean(CFG.supabaseUrl && CFG.supabaseAnonKey);
  }

  function sbHeaders(extra, withTeacher) {
    const h = Object.assign(
      {
        apikey: CFG.supabaseAnonKey,
        Authorization: `Bearer ${CFG.supabaseAnonKey}`,
        'Content-Type': 'application/json'
      },
      extra || {}
    );
    if (withTeacher) {
      const tp = getTeacherPass();
      if (tp) h['x-teacher-pass'] = tp;
    }
    return h;
  }

  // --- 2A：独立 geo_room / geo_students 表 ---
  async function ensureSupabaseRoomRow(teacherPass) {
    const tp = teacherPass || getTeacherPass();
    if (!tp || !hasSupabaseConfig() || transport !== 'supabase') return;
    const rid = encodeURIComponent(ROOM_ID);
    const check = await fetch(`${CFG.supabaseUrl}/rest/v1/geo_room?room_id=eq.${rid}&select=room_id`, {
      headers: sbHeaders()
    });
    if (!check.ok) return;
    const rows = await check.json();
    if (!rows.length) {
      await fetch(`${CFG.supabaseUrl}/rest/v1/geo_room`, {
        method: 'POST',
        headers: Object.assign(sbHeaders({ Prefer: 'resolution=merge-duplicates' }), { 'x-teacher-pass': tp }),
        body: JSON.stringify({
          room_id: ROOM_ID,
          unlocked_hw: snapshot.room.unlockedHw,
          unlocked_bots: snapshot.room.unlockedBots,
          easter_egg_open: snapshot.room.easterEggOpen,
          spotlight: snapshot.room.spotlight,
          student_url_override: snapshot.room.studentUrlOverride || ''
        })
      });
    }
  }

  async function pullSupabaseDedicated() {
    if (!hasSupabaseConfig() || isPulling) return false;
    isPulling = true;
    const version = studentVersion;
    const rid = encodeURIComponent(ROOM_ID);
    try {
      const [rRes, sRes] = await Promise.all([
        fetch(`${CFG.supabaseUrl}/rest/v1/geo_room?room_id=eq.${rid}&select=*`, { headers: sbHeaders(), cache: 'no-store' }),
        fetch(`${CFG.supabaseUrl}/rest/v1/geo_students?room_id=eq.${rid}&select=*`, { headers: sbHeaders(), cache: 'no-store' })
      ]);
      if (!rRes.ok || !sRes.ok) return false;
      const [rRows, sRows] = await Promise.all([rRes.json(), sRes.json()]);
      transport = 'supabase';
      snapshot.mode = 'cloud';
      snapshot.connected = true;
      snapshot.cloudHint = '';

      if (rRows.length > 0) {
        const row = rRows[0];
        snapshot.room = mergeRoom({
          roomId: row.room_id || ROOM_ID,
          unlockedHw: Array.isArray(row.unlocked_hw) ? row.unlocked_hw : [true, false, false, false, false],
          unlockedBots: normalizeBots(row.unlocked_bots),
          easterEggOpen: Boolean(row.easter_egg_open),
          spotlight: row.spotlight || null,
          studentUrlOverride: row.student_url_override || ''
        });
      } else if (isTeacherAuthed()) {
        ensureSupabaseRoomRow().catch(() => {});
      }

      const nextStudents = {};
      (sRows || []).forEach((r) => {
        nextStudents[r.student_key] = {
          studentKey: r.student_key,
          studentId: r.student_id || '',
          name: r.name || '',
          brand: r.brand || '',
          city: r.city || '',
          currentStage: r.current_stage || 'hw:1',
          activeAction: r.active_action || 'viewing',
          copiedEgg: Boolean(r.copied_egg),
          hw: r.hw || {},
          lastSeenAt: Number(r.last_seen_at) || 0
        };
      });
      // 在途的旧查询不能覆盖刚刚交回的作业。读回时不再通知其他窗口重复拉取。
      if (version === studentVersion) snapshot.students = nextStudents;
      persistLocalAndBroadcast(false);
      notify();
      return true;
    } catch (_) {
      return false;
    } finally {
      isPulling = false;
    }
  }

  // --- 2B：共享云端命名空间通道（免执行 SQL，开箱即支持全网 4G/5G/电脑实时同步） ---
  async function pullSupabaseShared() {
    if (!hasSupabaseConfig() || isPulling) return false;
    isPulling = true;
    const version = studentVersion;
    try {
      const url =
        `${CFG.supabaseUrl}/rest/v1/hackathon_submissions` +
        `?room_id=eq.${encodeURIComponent(SHARED_HOST_ROOM)}` +
        `&student_id=like.${encodeURIComponent(SHARED_PREFIX)}*` +
        `&select=student_id,handoff_md,updated_at`;
      const res = await fetch(url, { headers: sbHeaders(), cache: 'no-store' });
      if (!res.ok) return false;
      const rows = await res.json();

      transport = 'supabase_shared';
      snapshot.mode = 'cloud';
      snapshot.connected = true;
      snapshot.cloudHint = '';

      let foundRoom = null;
      const nextStudents = {};

      (rows || []).forEach((r) => {
        const sid = String(r.student_id || '');
        if (!r.handoff_md) return;
        try {
          const parsed = JSON.parse(r.handoff_md);
          if (sid === SHARED_ROOM_KEY) {
            foundRoom = parsed;
          } else if (sid.startsWith(SHARED_STU_PREFIX)) {
            const stuKey = parsed.studentKey || sid.slice(SHARED_STU_PREFIX.length);
            nextStudents[stuKey] = Object.assign(
              {
                studentKey: stuKey,
                studentId: '',
                name: '',
                brand: '',
                city: '',
                currentStage: 'hw:1',
                activeAction: 'viewing',
                copiedEgg: false,
                hw: {},
                lastSeenAt: 0
              },
              parsed
            );
          }
        } catch (_) {}
      });

      snapshot.room = mergeRoom(foundRoom);
      // 在途的旧查询不能覆盖刚刚交回的作业。读回时不再通知其他窗口重复拉取。
      if (version === studentVersion) snapshot.students = nextStudents;
      persistLocalAndBroadcast(false);
      notify();
      return true;
    } catch (_) {
      return false;
    } finally {
      isPulling = false;
    }
  }

  function pullActiveCloud() {
    if (transport === 'supabase') return pullSupabaseDedicated();
    if (transport === 'supabase_shared') return pullSupabaseShared();
    return Promise.resolve(false);
  }

  function startSupabaseRealtime(isSharedTable, enableAutoSync = true) {
    clearInterval(wsHeartbeat);
    clearInterval(pollTimer);
    if (!enableAutoSync) return;
    try {
      const wsUrl =
        CFG.supabaseUrl.replace(/^http/i, 'ws') +
        `/realtime/v1/websocket?apikey=${encodeURIComponent(CFG.supabaseAnonKey)}&vsn=1.0.0`;
      sbWs = new WebSocket(wsUrl);
      const changes = isSharedTable
        ? [{ event: '*', schema: 'public', table: 'hackathon_submissions', filter: `room_id=eq.${SHARED_HOST_ROOM}` }]
        : [
            { event: '*', schema: 'public', table: 'geo_room', filter: `room_id=eq.${ROOM_ID}` },
            { event: '*', schema: 'public', table: 'geo_students', filter: `room_id=eq.${ROOM_ID}` }
          ];
      sbWs.onopen = () => {
        sbWs.send(
          JSON.stringify({
            topic: 'realtime:public:geo_sync',
            event: 'phx_join',
            payload: {
              config: {
                broadcast: { self: false },
                presence: { key: '' },
                postgres_changes: changes
              }
            },
            ref: '1'
          })
        );
        wsHeartbeat = setInterval(() => {
          if (sbWs && sbWs.readyState === WebSocket.OPEN) {
            sbWs.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(Date.now()) }));
          }
        }, 25000);
      };
      sbWs.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.event === 'postgres_changes') {
            if (isSharedTable) {
              const rec = (msg.payload && (msg.payload.record || msg.payload.old_record)) || {};
              if (rec.student_id && !String(rec.student_id).startsWith(SHARED_PREFIX)) return;
            }
            pullActiveCloud();
          }
        } catch (_) {}
      };
    } catch (_) {}

    // 3 秒轻量轮询兜底（应对酒店/园区防火墙屏蔽 WebSocket）
    pollTimer = setInterval(() => {
      if ((transport === 'supabase' || transport === 'supabase_shared') && !document.hidden) {
        pullActiveCloud();
      }
    }, 3000);
  }

  // ==================== 写入操作（自动路由到当前激活通道） ====================
  async function updateRoom(patch) {
    if (!isTeacherAuthed()) {
      throw new Error('请先输入老师口令');
    }
    const nextRoom = mergeRoom(Object.assign({}, snapshot.room, patch, { updatedAt: Date.now() }));
    let result;

    if (transport === 'server') {
      result = await fetch('/api/geo/room', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-teacher-pass': getTeacherPass() },
        body: JSON.stringify({ patch })
      });
    } else if (transport === 'supabase') {
      await ensureSupabaseRoomRow();
      const rid = encodeURIComponent(ROOM_ID);
      const dbPatch = { updated_at: new Date().toISOString() };
      if ('unlockedHw' in patch) dbPatch.unlocked_hw = nextRoom.unlockedHw;
      if ('unlockedBots' in patch) dbPatch.unlocked_bots = nextRoom.unlockedBots;
      if ('easterEggOpen' in patch) dbPatch.easter_egg_open = nextRoom.easterEggOpen;
      if ('spotlight' in patch) dbPatch.spotlight = nextRoom.spotlight;
      if ('studentUrlOverride' in patch) dbPatch.student_url_override = nextRoom.studentUrlOverride;
      result = await fetch(`${CFG.supabaseUrl}/rest/v1/geo_room?room_id=eq.${rid}`, {
        method: 'PATCH',
        headers: sbHeaders({}, true),
        body: JSON.stringify(dbPatch)
      });
    } else if (transport === 'supabase_shared') {
      result = await fetch(`${CFG.supabaseUrl}/rest/v1/hackathon_submissions?on_conflict=room_id,student_id`, {
        method: 'POST',
        headers: sbHeaders({ Prefer: 'resolution=merge-duplicates,return=minimal' }, true),
        body: JSON.stringify({
          room_id: SHARED_HOST_ROOM,
          student_id: SHARED_ROOM_KEY,
          work_title: 'GEO_DAY08_ROOM',
          work_url: '',
          work_note: '',
          handoff_md: JSON.stringify(nextRoom),
          has_html: false,
          has_handoff: false,
          submitted: false,
          updated_at: new Date().toISOString()
        })
      });
    }
    if (result && !result.ok) throw new Error('课堂状态未能保存');
    // 等课堂服务确认后再显示新状态，失败时保留原来的锁定状态。
    snapshot.room = mergeRoom(Object.assign({}, snapshot.room, patch, {updatedAt:nextRoom.updatedAt}));
    persistLocalAndBroadcast();
    notify();
  }

  async function resetClassroom() {
    if (!isTeacherAuthed()) throw new Error('请先输入老师口令 qieman666');
    const keepUrl = snapshot.room.studentUrlOverride || '';
    snapshot.room = Object.assign(defaultRoom(), { studentUrlOverride: keepUrl });
    snapshot.students = {};
    persistLocalAndBroadcast();
    notify();

    if (transport === 'server') {
      await fetch('/api/geo/room', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-teacher-pass': getTeacherPass() },
        body: JSON.stringify({ resetAll: true })
      });
    } else if (transport === 'supabase') {
      const rid = encodeURIComponent(ROOM_ID);
      await Promise.all([
        fetch(`${CFG.supabaseUrl}/rest/v1/geo_students?room_id=eq.${rid}`, {
          method: 'DELETE',
          headers: sbHeaders({}, true)
        }),
        fetch(`${CFG.supabaseUrl}/rest/v1/geo_room?room_id=eq.${rid}`, {
          method: 'PATCH',
          headers: sbHeaders({}, true),
          body: JSON.stringify({
            unlocked_hw: snapshot.room.unlockedHw,
            unlocked_bots: snapshot.room.unlockedBots,
            easter_egg_open: false,
            spotlight: null,
            updated_at: new Date().toISOString()
          })
        })
      ]);
    } else if (transport === 'supabase_shared') {
      // 仅精确删除 geo__day08-geo-2026__* 前缀记录，绝不影响 Day 09 黑客松数据
      const delUrl =
        `${CFG.supabaseUrl}/rest/v1/hackathon_submissions` +
        `?room_id=eq.${encodeURIComponent(SHARED_HOST_ROOM)}` +
        `&student_id=like.${encodeURIComponent(SHARED_PREFIX)}*`;
      await fetch(delUrl, {
        method: 'DELETE',
        headers: sbHeaders({}, true)
      });
      await updateRoom(snapshot.room);
    }
  }

  // 云端整份保存学员记录，心跳、切换环节和提交需要依次发送。
  function upsertStudent(payload) {
    studentWrites = studentWrites.then(() => saveStudent(payload)).catch(() => false);
    return studentWrites;
  }

  async function postStudent(url, options) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      return await fetch(url, {...options, signal:controller.signal});
    } finally {
      clearTimeout(timeout);
    }
  }

  async function saveStudent(payload) {
    const key = payload.studentKey;
    if (!key) return;
    const prev = (key===DEMO_KEY ? demoRecord : snapshot.students[key]) || { studentKey: key, hw: {} };
    const mergedHw = Object.assign({}, prev.hw || {});
    if (payload.hw && typeof payload.hw === 'object') {
      Object.keys(payload.hw).forEach((hk) => {
        mergedHw[hk] = Object.assign({}, mergedHw[hk] || {}, payload.hw[hk]);
      });
    }
    const nextStu = {
      studentKey: key,
      studentId: payload.studentId != null ? payload.studentId : prev.studentId || '',
      name: payload.name != null ? payload.name : prev.name || '',
      brand: payload.brand != null ? payload.brand : prev.brand || '',
      city: payload.city != null ? payload.city : prev.city || '',
      currentStage: payload.currentStage || prev.currentStage || 'hw:1',
      activeAction: payload.activeAction || prev.activeAction || 'viewing',
      copiedEgg: payload.copiedEgg != null ? Boolean(payload.copiedEgg) : Boolean(prev.copiedEgg),
      hw: mergedHw,
      lastSeenAt: Date.now()
    };
    // 示例只留在当前标签页，不向老师端报到，也不会占用 08 号。
    if (key===DEMO_KEY) {
      demoRecord=nextStu;
      sessionStorage.setItem(DEMO_SESSION+'_record', JSON.stringify(nextStu));
      notify();
      return true;
    }
    let response;

    if (transport === 'server') {
      response = await postStudent('/api/geo/student', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextStu)
      });
    } else if (transport === 'supabase') {
      response = await postStudent(`${CFG.supabaseUrl}/rest/v1/geo_students?on_conflict=room_id,student_key`, {
        method: 'POST',
        headers: sbHeaders({ Prefer: 'resolution=merge-duplicates' }),
        body: JSON.stringify({
          room_id: ROOM_ID,
          student_key: nextStu.studentKey,
          student_id: nextStu.studentId,
          name: nextStu.name,
          brand: nextStu.brand,
          city: nextStu.city,
          current_stage: nextStu.currentStage,
          active_action: nextStu.activeAction,
          copied_egg: nextStu.copiedEgg,
          hw: nextStu.hw,
          last_seen_at: nextStu.lastSeenAt,
          updated_at: new Date().toISOString()
        })
      });
    } else if (transport === 'supabase_shared') {
      response = await postStudent(`${CFG.supabaseUrl}/rest/v1/hackathon_submissions?on_conflict=room_id,student_id`, {
        method: 'POST',
        headers: sbHeaders({ Prefer: 'resolution=merge-duplicates,return=minimal' }, isTeacherAuthed()),
        body: JSON.stringify({
          room_id: SHARED_HOST_ROOM,
          student_id: SHARED_STU_PREFIX + nextStu.studentKey,
          work_title: `#${nextStu.studentId} ${nextStu.name}`.slice(0, 60),
          work_url: '',
          work_note: nextStu.currentStage,
          handoff_md: JSON.stringify(nextStu),
          has_html: false,
          has_handoff: false,
          submitted: false,
          updated_at: new Date().toISOString()
        })
      });
    }
    if (response && !response.ok) return false;
    studentVersion++;
    snapshot.students[key] = nextStu;
    persistLocalAndBroadcast();
    notify();
    return true;
  }

  async function reportStudentProgress(patch) {
    const sess = getStudentSession();
    if (!sess || !sess.studentKey) return;
    return upsertStudent(
      Object.assign(
        {
          studentKey: sess.studentKey,
          studentId: sess.studentId,
          name: sess.name,
          brand: sess.brand,
          city: sess.city
        },
        patch || {}
      )
    );
  }

  function getStudentEntryUrl() {
    const custom = String(snapshot.room.studentUrlOverride || '').trim();
    if (custom) return custom;
    if (transport === 'server' && snapshot.lanOrigin && (location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      return snapshot.lanOrigin.replace(/\/$/, '') + '/student.html';
    }
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      try { return new URL('student.html', location.href).href; } catch (_) {}
    }
    if (CFG.publicStudentUrl) return String(CFG.publicStudentUrl).trim();
    try {
      return new URL('student.html', location.href).href;
    } catch (_) {
      return 'student.html';
    }
  }

  function exportCsv() {
    const P = global.GEOClassroomPrompts;
    const rows = [
      ['学号', '姓名', '品牌/门店', '城市/范围', '当前环节', '打法完成关数', '3个买单词', '主攻AI与自有账号', '经营数据与服务事实', '逐句核对结果', '文章初稿', '已复制专属战队',
       '组队完成步数', '总管的业务确认', '老板选定的顾客问题', '老板确认的主稿', '改写专员', '正在求助']
    ];
    const list = Object.values(snapshot.students || {}).sort((a, b) =>
      String(a.studentId).localeCompare(String(b.studentId), 'zh-CN', { numeric: true })
    );
    list.forEach((stu) => {
      const prof = P ? P.buildSixGridProfile(stu) : {};
      const steps = P.TEAM_STEPS;
      const completed = steps.filter(b => P.teamStepDone(stu,b));
      const help = steps.filter(b => stu.hw?.[b.id]?.helpAt);
      rows.push([
        stu.studentId || '',
        stu.name || '',
        stu.brand || '',
        stu.city || '',
        (P && P.STAGE_LABELS[stu.currentStage]) || stu.currentStage || '',
        `${prof.completedHwCount || 0}/5`,
        (prof.questions || []).join(' ｜ '),
        prof.cells ? prof.cells[3].value : '',
        (prof.evidence || []).map(e=>e.fact+(e.source?'（'+e.source+'）':'')).join(' ｜ '),
        (prof.approved || []).map(r=>r.mode==='edit'?`${r.original} → ${r.result}`:`保留　${r.result}`).join(' ｜ '),
        (prof.draft || '').replace(/\r?\n/g, ' '),
        stu.copiedEgg ? '是' : '否',
        `${completed.length}/4`,
        ...steps.map(b => {
          const record = stu.hw?.[b.id];
          if (P.teamStepDone(stu,b)) return HOMEWORK[b.slide].reply ? record.reply : '已完成雇佣（自报）';
          if (record?.reply) return '待复核';
          return snapshot.room.unlockedBots[b.index] ? '未完成' : '未解锁';
        }),
        help.map(b => b.name).join('、')
      ]);
    });
    // 保留学生原话为文本，避免表格软件将粘贴的内容当作公式。
    const cell = value => String(value ?? '').replace(/^(?=\s*[=+@-])/, "'").replace(/"/g, '""');
    const csv = '\uFEFF' + rows.map((r) => r.map((c) => `"${cell(c)}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `DAY08-GEO课堂学员作业汇总-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function refreshNow() {
    if (transport === 'server') {
      try {
        const res = await fetch('/api/geo/state', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data && data.ok && data.state) {
            snapshot.room = mergeRoom(data.state.room);
            snapshot.students = data.state.students || {};
            persistLocalAndBroadcast();
            notify();
            return true;
          }
        }
      } catch (_) {}
      return false;
    }
    if (transport === 'supabase' || transport === 'supabase_shared') {
      return await pullActiveCloud();
    }
    const next = loadLocalSnapshot();
    snapshot.room = next.room;
    snapshot.students = next.students;
    notify();
    return true;
  }

  async function init(opts) {
    autoSync = !(opts && opts.autoSync === false);
    const okServer = await tryConnectLocalServer();
    if (okServer) {
      if (!autoSync && sse) {
        try { sse.close(); } catch (_) {}
        sse = null;
      }
      return;
    }

    const okDedicated = await pullSupabaseDedicated();
    if (okDedicated) {
      startSupabaseRealtime(false, autoSync);
      return;
    }

    const okShared = await pullSupabaseShared();
    if (okShared) {
      startSupabaseRealtime(true, autoSync);
      return;
    }

    transport = 'local';
    snapshot.mode = 'local';
    snapshot.connected = true;
    notify();
  }

  function subscribe(fn) {
    listeners.add(fn);
    fn(snapshot);
    return () => listeners.delete(fn);
  }

  global.GEOClassroomSync = {
    init,
    refreshNow,
    subscribe,
    getSnapshot: () => demoRecord && getStudentSession()?.studentKey===DEMO_KEY
      ? {...snapshot, mode:'demo', students:{[DEMO_KEY]:demoRecord}} : snapshot,
    isTeacherAuthed,
    loginTeacher,
    logoutTeacher,
    getStudentSession,
    isStudentPassValid,
    getStudentPasscode,
    loginStudent,
    logoutStudent,
    isStudentOnline,
    updateRoom,
    resetClassroom,
    reportStudentProgress,
    getStudentEntryUrl,
    exportCsv
  };
})(window);
