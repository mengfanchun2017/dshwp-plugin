/* 代码仓库同步 smoke —— 用真 git 仓库验证，不 mock。
 *
 * 为什么必须真跑：syncCodeRepo 的正确性全在 git 的实际行为里
 * （pull --rebase --autostash 会不会失败、冲突时 rebase --abort 留不留现场）。
 * 打桩只能验证「我写了这行代码」，验证不了「git 真的这么做」。
 *
 * 覆盖：
 *   1. 非 git 目录 / 不存在的目录 → 明确报错，不崩
 *   2. 有改动 → add/commit 真的产生提交，提交信息带文件摘要
 *   3. 无改动 → 不产生空提交
 *   4. 无 remote → 只本地提交，不报错
 *   5. 有 remote → 首次推送（远端还没有该分支）不被当成失败
 *   6. 双端分叉 → pull --rebase 整合，不产生 merge 提交
 *   7. .gitignore 生效 → 被忽略的文件不入库
 *
 * 用法：node test\repo-sync-smoke.cjs
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

let pass = 0;
let fail = 0;
const fails = [];

function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  ok   ' + name); }
  else { fail++; fails.push(name + (detail ? ' — ' + detail : '')); console.log('  FAIL ' + name + (detail ? ' — ' + detail : '')); }
}

/* git 在测试里必须带身份，否则 commit 直接失败（CI 环境没有全局配置）。 */
const GENV = {
  ...process.env,
  GIT_AUTHOR_NAME: 'smoke', GIT_AUTHOR_EMAIL: 'smoke@test',
  GIT_COMMITTER_NAME: 'smoke', GIT_COMMITTER_EMAIL: 'smoke@test',
  GIT_TERMINAL_PROMPT: '0',
};

function g(cwd, args, allowFail) {
  try {
    return { ok: true, out: execFileSync('git', ['-C', cwd, ...args], { env: GENV, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim() };
  } catch (e) {
    if (allowFail) return { ok: false, out: String(e.stdout || '').trim(), err: String(e.stderr || e.message || '').trim() };
    throw e;
  }
}

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'synchub-repo-'));
const created = [];

function mkRepo(name) {
  const d = path.join(ROOT, name);
  fs.mkdirSync(d, { recursive: true });
  g(d, ['init', '-b', 'main']);
  return d;
}
function write(d, rel, content) {
  const p = path.join(d, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content, 'utf8');
}

(async () => {
  const idx = path.join(__dirname, '..', 'lib', 'index.js');

  /* ── A. 源码级护栏 ─────────────────────────────────────────────── */
  console.log('\nA. 源码级护栏');
  const src = fs.readFileSync(idx, 'utf8');
  ok('注册了 /repos 只读路由', src.includes("path: '/api/dsh-synchub/repos'"));
  ok('注册了 /repos/sync 动作路由', src.includes("path: '/api/dsh-synchub/repos/sync'"));
  ok('push 前必先 pull --rebase --autostash',
    /pull',\s*'--rebase',\s*'--autostash'/.test(src));
  ok('冲突时执行 rebase --abort（不静默覆盖）', src.includes("['rebase', '--abort']"));
  ok('代码仓库同步与 idle 自动推送是两套独立闸门', src.includes('codeRepoAutoEnabled') && src.includes('autoPush'));
  ok('默认不开启自动提交（不默默改别人仓库）', /codeRepoAutoEnabled:\s*false/.test(src));
  ok('默认不开启自动提交（不默默改别人仓库）', /codeRepoAutoEnabled:\s*false/.test(src));
  /* 0.25.0 事故回归（ADR-052）：dw-base 的 _tmp/probe-video 空内嵌仓库 + edge-profile 433MB。
     护栏是行为测试（见 D2），这里同时锁住实现不能回退到 20s 超时的裸 git add -A。 */
  ok('自动提交前写本机运行产物护栏', /async function ensureAutoExcludes/.test(src) && /AUTO_EXCLUDE_PATTERNS/.test(src));
  ok('git add 不再用 20s 硬超时，且容忍单个索引失败', /'add', '-A', '--ignore-errors'\], 300000/.test(src), '退回短超时/裸 add 会让大仓再次永远同步失败');
  ok('批量同步失败返回可读顶层 error', /1,?\d*\}\s*个仓库同步失败|个仓库同步失败/.test(src));
  /* 0.19.0：候选发现（只读）。为什么必须是独立路由而不是前端猜：
     前端拿不到文件系统；而「发现 ≠ 登记」的边界要由宿主半来守。 */
  ok('注册了 /repos/candidates 只读发现路由', src.includes("path: '/api/dsh-synchub/repos/candidates'"));
  ok('发现用 .git 存在性，不逐个起 git 进程', /function gitKindOf/.test(src) && /function repoScanWalk/.test(src));
  ok('per-repo autoCommitMinutes 死字段已删除', !/autoCommitMinutes/.test(src));
  ok('id 撞名用父目录名兜底，不静默丢弃', /`\$\{parent\}-\$\{id\}`/.test(src) && /byPath\.has\(key\)/.test(src));
  /* 性能护栏：Windows 上每条 git 命令 ~80-120ms 进程开销，少起进程比少读数据重要。
     codeRepoState 曾用 7 条命令（两个仓库 = 1.0s，每 20s 轮询一次）。
     现在必须靠 status --branch 一条拿齐，改回多条会让侧边栏变卡。 */
  const stateSrc = /async function codeRepoState[\s\S]*?\n}/.exec(src)[0];
  ok('codeRepoState 用 status --branch 一条拿齐领先/落后',
    stateSrc.includes("'--branch'"), '改回 rev-list/rev-parse 会显著变慢');
  ok('codeRepoState 里 git 调用不超过 3 处（含并发）',
    (stateSrc.match(/await git\(/g) || []).length <= 3,
    '实际 ' + (stateSrc.match(/await git\(/g) || []).length + ' 处');
  ok('多个仓库并发取状态，不串行',
    /Promise\.all\(list\.map/.test(src), '仓库间应并发');

  /* ── B. 边界与错误态 ───────────────────────────────────────────── */
  console.log('\nB. 边界与错误态（先测失败态，避免只测成功态）');
  const mod = await import('file://' + idx.replace(/\\/g, '/'));
  const T = mod.__test || {};

  ok('导出了 codeRepoState', typeof T.codeRepoState === 'function');
  ok('导出了 syncCodeRepo', typeof T.syncCodeRepo === 'function');
  ok('导出了 codeRepoCandidates', typeof T.codeRepoCandidates === 'function');

  const missing = await T.codeRepoState({ id: 'x', path: path.join(ROOT, 'nope') });
  ok('不存在的目录 → exists=false 且给出原因', missing.exists === false && Boolean(missing.error));

  const notGit = path.join(ROOT, 'notgit');
  fs.mkdirSync(notGit, { recursive: true });
  const ng = await T.codeRepoState({ id: 'n', path: notGit });
  ok('不是 git 目录 → initialized=false 且给出原因', ng.initialized === false && Boolean(ng.error));

  const badSync = await T.syncCodeRepo({}, { id: 'n', path: notGit });
  ok('对非 git 目录执行同步 → ok=false，不抛异常', badSync.ok === false && badSync.steps.length > 0);
  const badAll = await T.syncAllCodeRepos({ codeRepos: [{ id: 'n', path: notGit }] });
  ok('批量同步失败带人可读 error（不再是截断 JSON）', badAll.ok === false && /^1\/1 个仓库同步失败：n:/.test(badAll.error || ''), badAll.error);

  /* ── C. 本地仓库：提交与空提交 ─────────────────────────────────── */
  console.log('\nC. 本地仓库（无远端）');
  const r1 = mkRepo('local-only');
  created.push(r1);
  write(r1, 'a.txt', 'hello\n');
  write(r1, 'docs/b.md', '# b\n');

  const st1 = await T.codeRepoState({ id: 'local', path: r1 });
  ok('有未提交文件时 unsynced > 0', st1.unsynced >= 2, 'unsynced=' + st1.unsynced);
  ok('读到分支名 main', st1.branch === 'main', 'branch=' + st1.branch);

  const s1 = await T.syncCodeRepo({}, { id: 'local', path: r1 });
  ok('无远端时同步成功（只本地提交）', s1.ok === true, JSON.stringify(s1.steps));
  ok('确实产生了提交', Boolean(s1.committed), 'committed=' + s1.committed);

  const msg = g(r1, ['log', '-1', '--format=%B'], true);
  ok('提交信息带文件摘要（不是只有时间戳）',
    /a\.txt|docs\/b\.md/.test(msg.out), msg.out.slice(0, 120));
  ok('提交信息用 synchub 前缀', /synchub:/.test(msg.out));

  const cnt1 = Number(g(r1, ['rev-list', '--count', 'HEAD'], true).out || 0);
  const s2 = await T.syncCodeRepo({}, { id: 'local', path: r1 });
  const cnt2 = Number(g(r1, ['rev-list', '--count', 'HEAD'], true).out || 0);
  ok('无改动时再同步 → 不产生空提交', cnt1 === cnt2, `${cnt1} -> ${cnt2}`);
  ok('无改动时也报 ok（不是错误）', s2.ok === true);

  /* ── D. .gitignore 生效 ───────────────────────────────────────── */
  console.log('\nD. .gitignore');
  const r2 = mkRepo('ign');
  created.push(r2);
  write(r2, '.gitignore', 'secret.env\n*.log\nbig/\n');
  write(r2, 'keep.txt', 'keep\n');
  write(r2, 'secret.env', 'TOKEN=abc\n');
  write(r2, 'debug.log', 'log\n');
  write(r2, 'big/blob.bin', 'x\n');
  const s3 = await T.syncCodeRepo({}, { id: 'ign', path: r2 });
  ok('.gitignore 生效：同步成功', s3.ok === true, JSON.stringify(s3.steps));
  const tracked = g(r2, ['ls-files']);
  ok('被忽略的文件未入库', !/secret\.env|debug\.log|big\/blob/.test(tracked.out), tracked.out);
  ok('未被忽略的文件已入库', /keep\.txt/.test(tracked.out));

  /* ── D2. 运行产物护栏（0.25.0 真实事故回归）─────────────────────── */
  console.log('\nD2. 运行产物护栏（空内嵌 git 仓 / 浏览器 profile）');
  const rRt = mkRepo('runtime-guard');
  created.push(rRt);
  write(rRt, 'note.md', 'keep\n');
  /* 复刻 dw-base/_tmp/probe-video：git init 了但没有任何提交的内嵌仓库。
     旧实现 git add -A 会 fatal: does not have a commit checked out。 */
  const nested = path.join(rRt, '_tmp', 'probe-video');
  fs.mkdirSync(nested, { recursive: true });
  g(nested, ['init', '-b', 'main']);
  write(nested, 'scratch.txt', 'scratch\n');
  /* 复刻 dw-base/demo-ddentos/edge-profile：浏览器登录态/缓存。 */
  write(rRt, 'demo-ddentos/edge-profile/Default/Network/Cookies', 'cookie-bytes\n');
  write(rRt, 'demo-ddentos/edge-profile/Default/History', 'history\n');
  write(rRt, 'demo-ddentos/keep.txt', 'real source\n');
  const exFile = path.join(rRt, '.git', 'info', 'exclude');
  fs.appendFileSync(exFile, 'my-local-rule.xyz\n', 'utf8');
  const sRt = await T.syncCodeRepo({}, { id: 'rt', path: rRt });
  ok('空内嵌仓库 + 浏览器目录不阻塞同步', sRt.ok === true, JSON.stringify(sRt.steps));
  const filesRt = g(rRt, ['ls-files']).out;
  ok('运行产物没有进提交', !/_tmp\/|edge-profile/.test(filesRt), filesRt);
  ok('普通源码照常入库', /note\.md/.test(filesRt) && /demo-ddentos\/keep\.txt/.test(filesRt), filesRt);
  const exText = fs.readFileSync(exFile, 'utf8');
  ok('护栏写本机 info/exclude 且不改 .gitignore', exText.includes('>>> dsh-synchub auto excludes >>>') && exText.includes('edge-profile/') && !fs.existsSync(path.join(rRt, '.gitignore')));
  ok('用户原有 exclude 规则保留', exText.includes('my-local-rule.xyz'));
  const stRt = await T.codeRepoState({ id: 'rt', path: rRt });
  ok('护栏路径不再被算作待同步欠账', stRt.unsynced === 0, 'unsynced=' + stRt.unsynced);
  const sRt2 = await T.syncCodeRepo({}, { id: 'rt', path: rRt });
  ok('重复同步幂等（exclude 不重复追加、不产生空提交）', sRt2.ok === true && fs.readFileSync(exFile, 'utf8') === exText && sRt2.committed === null);
  ok('护栏常量导出给离线测试', Array.isArray(T.AUTO_EXCLUDE_PATTERNS) && T.AUTO_EXCLUDE_PATTERNS.includes('_tmp/') && typeof T.ensureAutoExcludes === 'function');

  /* ── D3. 超大文件护栏（0.25.0：hf-test/bin/ffmpeg.exe 100.54MB 被 GitHub 拒收）── */
  console.log('\nD3. 超大文件护栏');
  const rBig = mkRepo('oversize-guard');
  created.push(rBig);
  write(rBig, 'small.txt', 'ok\n');
  const bigAbs = path.join(rBig, 'hf-test', 'bin', 'ffmpeg.exe');
  write(rBig, 'hf-test/bin/ffmpeg.exe', 'placeholder\n');
  /* 稀疏文件：大小 >95MB，不真占 96MB 磁盘、不真写 96MB 数据。 */
  const fd = fs.openSync(bigAbs, 'r+');
  fs.ftruncateSync(fd, 96 * 1024 * 1024);
  fs.closeSync(fd);
  const sBig = await T.syncCodeRepo({}, { id: 'big', path: rBig });
  ok('待提交的超大文件被提前拦截', sBig.ok === false && (sBig.steps || []).some(s => s.id === 'size'), JSON.stringify(sBig.steps).slice(0, 250));
  ok('拦截原因点名文件与 GitHub 上限', /ffmpeg\.exe/.test(sBig.message || '') && /95 MB|100MB/.test(sBig.message || ''), sBig.message);
  ok('拦截发生在暂存之前（没有半提交）', g(rBig, ['log', '-1'], true).ok === false && !g(rBig, ['diff', '--cached', '--name-only'], true).out);
  const bigFound = await T.findOversizePending(rBig);
  ok('findOversizePending 能识别超限文件', bigFound.length === 1 && bigFound[0].rel.replace(/\\/g, '/') === 'hf-test/bin/ffmpeg.exe', JSON.stringify(bigFound));
  ok('push 退出非 0 不再被正则猜成成功', !/everything up-to-date\|up to date/i.test(src.slice(src.indexOf('async function syncCodeRepo'), src.indexOf('async function syncAllCodeRepos'))));
  ok('有远端但探测失败不能当成无远端', /读取 origin 远端失败/.test(src));
  /* ── E. 有远端：首次推送 + 双端分叉 rebase ─────────────────────── */
  console.log('\nE. 有远端（本地 bare 仓库模拟 GitHub）');
  const bare = path.join(ROOT, 'origin.git');
  g(ROOT, ['init', '--bare', '-b', 'main', bare]);
  created.push(bare);

  const r3 = mkRepo('with-remote');
  created.push(r3);
  g(r3, ['remote', 'add', 'origin', bare]);
  write(r3, 'one.txt', '1\n');
  const s4 = await T.syncCodeRepo({}, { id: 'wr', path: r3 });
  ok('远端还没有该分支时，首次推送不算失败', s4.ok === true, JSON.stringify(s4.steps));
  ok('首次推送后远端有 main 分支',
    g(bare, ['rev-parse', '--verify', '--quiet', 'refs/heads/main'], true).ok === true);

  /* 模拟另一台机器：clone → 提交 → 推回，制造「远端领先」。 */
  const other = path.join(ROOT, 'other-machine');
  g(ROOT, ['clone', bare, other]);
  created.push(other);
  write(other, 'two.txt', '2\n');
  g(other, ['add', '-A']);
  g(other, ['commit', '-m', 'other: add two']);

  /* 本机也提交一笔，此时两端各有独立提交 → 必须 rebase 而非 merge。 */
  write(r3, 'three.txt', '3\n');
  g(r3, ['add', '-A']);
  g(r3, ['commit', '-m', 'mine: add three']);
  g(other, ['push', 'origin', 'main']);

  const beforeCount = Number(g(r3, ['rev-list', '--count', 'HEAD'], true).out || 0);
  const s5 = await T.syncCodeRepo({}, { id: 'wr', path: r3 });
  ok('分叉后同步成功（pull --rebase 整合）', s5.ok === true, JSON.stringify(s5.steps));
  const afterLog = g(r3, ['log', '--format=%s', '-n', '6']);
  ok('未产生 Merge 提交（用的是 rebase 不是 merge）',
    !/^Merge /m.test(afterLog.out), afterLog.out);
  ok('两端提交都在历史里', /other: add two/.test(afterLog.out) && /mine: add three/.test(afterLog.out));
  const afterCount = Number(g(r3, ['rev-list', '--count', 'HEAD'], true).out || 0);
  ok('rebase 后提交数增加（两个变三个，不是四个）', afterCount === beforeCount + 1,
    `${beforeCount} -> ${afterCount}`);
  ok('推送后与远端一致', g(r3, ['rev-parse', 'HEAD']).out === g(bare, ['rev-parse', 'refs/heads/main']).out);

  /* ── F. 汇总接口 ───────────────────────────────────────────────── */
  console.log('\nF. 汇总接口');
  const payload = await T.codeReposPayload({
    codeRepos: [
      { id: 'local', path: r1, enabled: true },
      { id: 'ign', path: r2, enabled: true },
      { id: 'gone', path: path.join(ROOT, 'gone'), enabled: true },
    ],
  });
  ok('返回 3 个仓库状态', payload.repos.length === 3);
  ok('统计只算启用中的', payload.total === 3, 'total=' + payload.total);
  ok('bad 仓库带上错误原因而非静默', payload.repos.find(r => r.id === 'gone').error !== null);

  const none = await T.codeReposPayload({});
  ok('未配置时安全返回空集（不崩）', none.ok === true && none.repos.length === 0);

  /* ── G. 候选发现（只读）──────────────────────────────────────────── */
  console.log('\nG. 候选发现（只读）');
  const scanRoot = path.join(ROOT, 'scan');
  const srAlpha = path.join(scanRoot, 'alpha');   mkRepo('scan/alpha');
  const srBeta  = path.join(scanRoot, 'nested', 'beta'); mkRepo('scan/nested/beta');
  const srPlain = path.join(scanRoot, 'plain');   fs.mkdirSync(srPlain, { recursive: true });
  const srNM    = path.join(scanRoot, 'nm', 'node_modules', 'dep'); mkRepo('scan/nm/node_modules/dep');
  const srWT    = path.join(scanRoot, 'wt');      fs.mkdirSync(srWT, { recursive: true });
  fs.writeFileSync(path.join(srWT, '.git'), 'gitdir: /elsewhere\n', 'utf8');
  created.push(srAlpha, srBeta, srPlain, srNM, srWT);

  const before = fs.readdirSync(scanRoot).sort().join(',');
  const cand = await T.codeRepoCandidates(
    { workspaceRoot: scanRoot, codeRepos: [{ id: 'alpha', path: srAlpha }] }, { root: scanRoot });
  const cp = (cand.candidates || []).map(c => c.path);
  ok('扫出根下仓库', cp.indexOf(srAlpha) >= 0, cp.join(' | '));
  ok('扫出嵌套仓库', cp.indexOf(srBeta) >= 0, cp.join(' | '));
  ok('非仓库目录不出现', cp.indexOf(srPlain) < 0);
  ok('node_modules 里的仓库被跳过', cp.indexOf(srNM) < 0, cp.join(' | '));
  ok('.git 是文件也算仓库（worktree/子模块）',
    cp.indexOf(srWT) >= 0 && cand.candidates.find(c => c.path === srWT).gitKind === 'file');
  ok('已登记的候选标 registered',
    cand.candidates.find(c => c.path === srAlpha).registered === true);
  ok('未登记的候选 registered=false',
    cand.candidates.find(c => c.path === srBeta).registered === false);
  ok('根目录本身不存在时安全返回', (await T.codeRepoCandidates({}, { root: path.join(ROOT, 'nope') })).rootExists === false);
  const rel = await T.codeRepoCandidates({}, { root: 'not-absolute' });
  ok('相对根被拒并给出 rootError', rel.ok === true && /绝对路径/.test(rel.rootError || ''), JSON.stringify(rel));
  const after = fs.readdirSync(scanRoot).sort().join(',');
  ok('扫描是只读的（目录内容未变）', before === after, before + ' -> ' + after);

  /* ── H. 登记规范化：id 撞名不丢仓库、死字段清理 ───────────────────── */
  console.log('\nH. 登记规范化');
  const dupA = path.join(ROOT, 'ids', 'one', 'repo'); mkRepo('ids/one/repo');
  const dupB = path.join(ROOT, 'ids', 'two', 'repo'); mkRepo('ids/two/repo');
  created.push(dupA, dupB);
  const merged = T.mergeConfig({}, { codeRepos: [{ path: dupA }, { path: dupB }, { path: dupA }] });
  ok('同名不同路径的两个仓库都保留（不再静默丢弃）',
    merged.codeRepos.length === 2, JSON.stringify(merged.codeRepos));
  ok('两个 id 不重复',
    new Set(merged.codeRepos.map(r => r.id)).size === 2, JSON.stringify(merged.codeRepos.map(r => r.id)));
  ok('同路径重复只留一条', merged.codeRepos.filter(r => r.path.toLowerCase() === dupA.toLowerCase()).length === 1);
  const legacy = T.mergeConfig({}, { codeRepos: [{ path: dupA, autoCommitMinutes: 5, enabled: false }] });
  ok('per-repo autoCommitMinutes 死字段已删除', !('autoCommitMinutes' in legacy.codeRepos[0]), JSON.stringify(legacy.codeRepos[0]));
  ok('enabled=false 被保留', legacy.codeRepos[0].enabled === false);

  /* ── I. 网络瞬断重试 + 技能面回归 ───────────────────────────────── */
  console.log('\nI. 瞬断重试 / 技能面');
  ok('网络类 git 操作都走重试（push + fetch/ls-remote）',
    /async function gitRetry/.test(src) && (src.match(/gitRetry\(/g) || []).length >= 7,
    'push 三处 + fetch/ls-remote 四处都该走重试');
  ok('非网络类失败不重试（不把认证失败当瞬断）', /GIT_TRANSIENT\.test/.test(src));
  ok('技能面已回归（用户级 ~/.dsh/skills）', /id: 'skills'/.test(src) && /roots: \['skills'\]/.test(src));
  ok('导出了 gitRetry', typeof T.gitRetry === 'function');
  const t0 = Date.now();
  const badRetry = await T.gitRetry(ROOT, ['rev-parse', '--verify', '--quiet', 'refs/heads/nope']);
  const elapsed = Date.now() - t0;
  ok('非瞬断失败立即返回（不空等重试）', badRetry.ok === false && elapsed < 1500, elapsed + 'ms');

  /* ── 清理 ─────────────────────────────────────────────────────── */
  for (const d of created) {
    try { fs.rmSync(d, { recursive: true, force: true }); } catch { /* 尽力 */ }
  }
  try { fs.rmSync(ROOT, { recursive: true, force: true }); } catch { /* 尽力 */ }

  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) {
    console.log('\n失败项：');
    fails.forEach(f => console.log('  - ' + f));
    process.exit(1);
  }
  console.log('REPO_SYNC_SMOKE_OK');
})().catch(e => {
  console.error('smoke 崩溃:', e && e.stack || e);
  process.exit(1);
});
