// 九炼成钢 DAY 08 · GEO 流量实战 · 双端课堂实时同步配置
// 支持跨局域网 / 4G / 5G 手机与电脑异网实时同步（Supabase 云端直连 + 本地服务/本机双窗兜底）

window.GEO_CLASS_CONFIG = {
  // 课堂房间号（与 Day 09 黑客松数据完全隔离）
  roomId: 'day08-geo-2026',

  // Supabase 云端项目参数（国内微信 / 4G / 5G / 异网电脑免配置直连）
  supabaseUrl: 'https://hlqlvhaoushvhwgytudp.supabase.co',
  supabaseAnonKey: 'sb_publishable_UyXE9KKbUQkqEStgO-mduQ_PlxqnjLl',

  // 老师控场口令 SHA-256 校验值（对应口令：qieman666）
  teacherPasscodeHash: 'ea61a04ad4f9efbc88479348bb8cbe7923f33a9bf78abb3f87c341f249574100',

  // 学员课堂密码（对应密码：qieman1224）
  defaultStudentPasscode: 'qieman1224',
  studentPasscodeHash: 'de39ced1a6371f33cdfc476880ff78e0321c9af31b0a9ab7de0cd2311358dbf3',

  // 线上同学版默认公网入口（即使老师本地双击离线打开课件，大屏二维码也能直接扫进线上同学端并跨网同步）
  publicStudentUrl: 'https://crazygoudanli.github.io/jlcg-day08-geo/student.html'
};
