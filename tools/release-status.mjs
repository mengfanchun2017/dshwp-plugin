#!/usr/bin/env node
/**
 * release-status.mjs — DSH 插件发布状态跟踪（纯脚本，不调用模型、不消耗 token）
 *
 * 产出（都在仓库根）：
 *   RELEASE-STATUS.md  人看的每日状态表（每天覆盖）
 *   release-status.json 机器状态 + 最近 90 次运行摘要
 *
 * 每次运行读取/计算：
 *   1. 本地：list.json 的 active 插件 + 顶层 dsh-* 下声明了 dsh.bundle 的包；package.json 版本、未提交改动
 *   2. GitHub master：插件 package.json 版本（dshmarket 实际读取的版本）、master 提交、与本地 HEAD 的领先/落后
 *   3. DSH 市场（awesome-dsh-plugin）：条目是否已收录；由 mengfanchun2017 提的 PR 里哪些改了该条目
 *        - 待审 PR：PR 创建当时 GitHub master 上该插件的版本
 *        - 已合并 PR：PR 合并当时 GitHub master 上该插件的版本
 *   4. 市场当前可见版本 = 条目已收录时的 GitHub master package.json 版本
 *      （awesome-dsh-plugin 条目只有 url/name/category/description，不锁版本；dshmarket 读 GitHub master）
 *
 * 用法：node tools/release-status.mjs [--offline] [--no-fetch]
 * 网络全挂时不会崩：沿用上一次 JSON 里的远端数据，并在报告里标明「沿用上次」。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OUT_MD = path.join(ROOT, 'RELEASE-STATUS.md');
const OUT_JSON = path.join(ROOT, 'release-status.json');
const LOG = path.join(process.env.USERPROFILE || process.env.HOME || ROOT, '.dsh', 'logs', 'release-status.log');
const GIT_OWNER = 'mengfanchun2017';
const GIT_REPO = 'dshwp-plugin';
const BRANCH = 'master';
const MARKET_OWNER = 'awesome-dsh-plugin';
const MARKET_REPO = 'awesome-dsh-plugin';
const MARKET_BRANCH = 'main';
const NET_TIMEOUT_MS = 15000;
const TASK_NAME = 'DSH-Plugin-Release-Status';
const SCHEDULE = '每天 12:01（Asia/Shanghai）';

const ARGS = new Set(process.argv.slice(2));
const OFFLINE = ARGS.has('--offline');
const NO_FETCH = ARGS.has('--no-fetch') || OFFLINE;

const now = new Date();
const nowIso = now.toISOString();

function logLine(msg) {
  const line = `[${nowIso}] ${msg}`;
  try {
    fs.mkdirSync(path.dirname(LOG), { recursive: true });
    fs.appendFileSync(LOG, line + '\n', 'utf8');
  } catch { /* 日志失败不影响主流程 */ }
}

function resolveGit() {
  const cands = [];
  if (process.env.GIT_EXE) cands.push(process.env.GIT_EXE);
  try {
    const w = execFileSync(process.platform === 'win32' ? 'where.exe' : 'which', ['git'], {
      encoding: 'utf8', windowsHide: true, timeout: 8000,
    });
    for (const line of w.split(/\r?\n/)) { const s = line.trim(); if (s) cands.push(s); }
  } catch { /* PATH 里没有就继续找常见位置 */ }
  if (process.env.LOCALAPPDATA) cands.push(path.join(process.env.LOCALAPPDATA, 'Programs', 'MinGit', 'cmd', 'git.exe'));
  cands.push('git');
  for (const c of cands) {
    try {
      execFileSync(c, ['--version'], { stdio: 'ignore', windowsHide: true, timeout: 8000 });
      return c;
    } catch { /* try next */ }
  }
  return null;
}

const GIT = resolveGit();
function git(args, opts = {}) {
  if (!GIT) throw new Error('git not found');
  return execFileSync(GIT, args, {
    cwd: ROOT,
    encoding: 'utf8',
    windowsHide: true,
    timeout: opts.timeout || 30000,
    maxBuffer: 32 * 1024 * 1024,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
    input: opts.input,
  }).trim();
}

/** GitHub token：先看环境变量，再从 git 凭据管理器取（不打印、不落盘）。取不到就匿名（60 次/小时，够一天一次）。 */
let TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
function loadToken() {
  if (TOKEN || OFFLINE || !GIT) return;
  try {
    const out = execFileSync(GIT, ['credential', 'fill'], {
      cwd: ROOT,
      encoding: 'utf8',
      windowsHide: true,
      timeout: 8000,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
      input: 'protocol=https\nhost=github.com\n\n',
    });
    const m = out.match(/^password=(.*)$/m);
    if (m && m[1].trim()) TOKEN = m[1].trim();
  } catch { /* 匿名继续 */ }
}
loadToken();

let netFailures = 0;
let netDown = false;
async function http(url, opts = {}) {
  if (netDown || OFFLINE) return { ok: false, status: 0, text: '', error: 'offline' };
  const headers = { 'User-Agent': 'dsh-release-status/1.0', Accept: 'application/vnd.github+json', ...(opts.headers || {}) };
  if (opts.auth && TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
  let last;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, { headers, signal: AbortSignal.timeout(opts.timeout || NET_TIMEOUT_MS) });
      const text = await r.text();
      netFailures = 0;
      return { ok: r.ok, status: r.status, text };
    } catch (e) {
      last = e;
      netFailures++;
      if (netFailures >= 3) netDown = true;
    }
  }
  return { ok: false, status: 0, text: '', error: String((last && last.message) || last) };
}

function safeReadJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}
function writeFileAtomic(file, content) {
  const tmp = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, content, 'utf8');
  fs.renameSync(tmp, file);
}
function shortSha(sha) { return sha ? String(sha).slice(0, 7) : '—'; }
function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
}
function cell(s) { return String(s == null ? '—' : s).replace(/\|/g, '\\|').replace(/\n/g, ' '); }

function versionAt(ref, dateIso, dir) {
  if (!ref || !dateIso) return null;
  try {
    const sha = git(['log', '-1', '--format=%H', `--before=${dateIso}`, ref, '--', `${dir}/package.json`]);
    if (!sha) return null;
    const pj = JSON.parse(git(['show', `${sha}:${dir}/package.json`]));
    return pj.version || null;
  } catch { return null; }
}

async function checkSummary(headSha) {
  if (!headSha) return null;
  const r = await http(`https://api.github.com/repos/${MARKET_OWNER}/${MARKET_REPO}/commits/${headSha}/check-runs`, { auth: true });
  if (!r.ok) return null;
  try {
    const j = JSON.parse(r.text);
    const runs = j.check_runs || [];
    if (!runs.length) return { state: 'none', text: '暂无检查' };
    const pending = runs.some((x) => x.status !== 'completed');
    const failed = runs.some((x) => x.status === 'completed' && x.conclusion && !['success', 'neutral', 'skipped'].includes(x.conclusion));
    const text = `${runs.length} 项${pending ? '进行中' : failed ? '有失败' : '通过'}`;
    return { state: pending ? 'pending' : failed ? 'failed' : 'success', text, names: runs.map((x) => x.name) };
  } catch { return null; }
}

async function main() {
  const prev = safeReadJson(OUT_JSON);
  const prevByName = new Map(((prev && prev.plugins) || []).map((p) => [p.name, p]));

  /* ---------- 本地 Git ---------- */
  let localHead = null; let gitError = '';
  try { localHead = git(['rev-parse', 'HEAD']); } catch (e) { gitError = String(e.message || e).slice(0, 200); }
  let fetchOk = null; let fetchError = '';
  if (!NO_FETCH) {
    try { git(['fetch', '--quiet', 'origin', BRANCH], { timeout: 45000 }); fetchOk = true; }
    catch (e) { fetchOk = false; fetchError = String(e.message || e).split(/\r?\n/)[0].slice(0, 200); }
  }
  let originHead = null;
  try { originHead = git(['rev-parse', `origin/${BRANCH}`]); } catch { /* no origin ref */ }
  let ahead = null; let behind = null;
  if (originHead) {
    try {
      ahead = Number(git(['rev-list', '--count', `origin/${BRANCH}..HEAD`]));
      behind = Number(git(['rev-list', '--count', `HEAD..origin/${BRANCH}`]));
    } catch { /* ignore */ }
  }
  /* 远端 master 真实提交：git fetch 成功就用它；否则问 GitHub API；再不行用旧 origin/master 并标注 */
  let remoteHead = fetchOk ? originHead : null;
  let remoteHeadStale = false;
  if (!remoteHead && !OFFLINE && !netDown) {
    const r = await http(`https://api.github.com/repos/${GIT_OWNER}/${GIT_REPO}/commits/${BRANCH}`, { auth: true });
    if (r.ok) { try { remoteHead = JSON.parse(r.text).sha || null; } catch { /* ignore */ } }
  }
  if (!remoteHead && originHead) { remoteHead = originHead; remoteHeadStale = true; }
  const versionRef = (() => {
    try { git(['rev-parse', '--verify', `origin/${BRANCH}`]); return `origin/${BRANCH}`; } catch { return 'HEAD'; }
  })();

  /* ---------- 插件清单：list.json active + 顶层 dsh-* 里声明了 dsh.bundle 的包 ---------- */
  const listDoc = safeReadJson(path.join(ROOT, 'list.json')) || { plugins: [] };
  const plugins = [];
  const seen = new Set();
  for (const p of (listDoc.plugins || [])) {
    if (p.status !== 'active') continue;
    const dir = p.dir || p.name;
    plugins.push({ name: p.name, dir, listed: true, listedVersion: p.version || null });
    seen.add(p.name);
  }
  try {
    for (const ent of fs.readdirSync(ROOT, { withFileTypes: true })) {
      if (!ent.isDirectory() || !/^dsh-/.test(ent.name)) continue;
      const pkgPath = path.join(ROOT, ent.name, 'package.json');
      if (!fs.existsSync(pkgPath)) continue;
      try {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
        if (pkg.dsh && pkg.dsh.bundle && !seen.has(pkg.name)) {
          plugins.push({ name: pkg.name, dir: ent.name, listed: false, listedVersion: null });
          seen.add(pkg.name);
        }
      } catch { /* 坏 package.json 留给单插件计算去报 */ }
    }
  } catch { /* ignore */ }
  plugins.sort((a, b) => a.dir.localeCompare(b.dir));

  /* ---------- DSH 市场 PR（一次搜索 + 每个 PR 的文件清单；只在有网时做） ---------- */
  let prs = [];
  let prError = '';
  if (!OFFLINE && !netDown) {
    const q = encodeURIComponent(`repo:${MARKET_OWNER}/${MARKET_REPO} is:pr author:${GIT_OWNER}`);
    const r = await http(`https://api.github.com/search/issues?q=${q}&per_page=100&sort=updated`, { auth: true });
    if (r.ok) {
      try {
        const items = JSON.parse(r.text).items || [];
        for (const it of items.slice(0, 30)) {
          const pr = {
            number: it.number,
            title: it.title,
            state: it.state,
            createdAt: it.created_at,
            updatedAt: it.updated_at,
            mergedAt: it.pull_request && it.pull_request.merged_at ? it.pull_request.merged_at : null,
            htmlUrl: it.html_url,
            dirs: [],
            mergeableState: null,
            checks: null,
            versionAtCreate: {},
            versionAtMerge: {},
          };
          const f = await http(`https://api.github.com/repos/${MARKET_OWNER}/${MARKET_REPO}/pulls/${it.number}/files?per_page=100`, { auth: true });
          if (f.ok) {
            try {
              for (const file of (JSON.parse(f.text) || [])) {
                const m = /^data\/plugins\/mengfanchun2017__dshwp-plugin--(.+)\.yml$/.exec(file.filename || '');
                if (m && !pr.dirs.includes(m[1])) pr.dirs.push(m[1]);
              }
            } catch { /* ignore */ }
          }
          if (pr.state === 'open') {
            const d = await http(`https://api.github.com/repos/${MARKET_OWNER}/${MARKET_REPO}/pulls/${it.number}`, { auth: true });
            if (d.ok) {
              try {
                const pd = JSON.parse(d.text);
                pr.mergeableState = pd.mergeable_state || null;
                pr.checks = await checkSummary(pd.head && pd.head.sha);
              } catch { /* ignore */ }
            }
          }
          for (const dir of pr.dirs) {
            pr.versionAtCreate[dir] = versionAt(versionRef, pr.createdAt, dir);
            if (pr.mergedAt) pr.versionAtMerge[dir] = versionAt(versionRef, pr.mergedAt, dir);
          }
          prs.push(pr);
        }
      } catch (e) { prError = String(e.message || e); }
    } else {
      prError = r.error || `HTTP ${r.status}`;
    }
  }
  let prStale = false;
  if ((OFFLINE || netDown || prError) && prev && Array.isArray(prev.prs)) {
    prs = prev.prs; prStale = true;
  }

  /* ---------- 每个插件 ---------- */
  const outPlugins = [];
  for (const p of plugins) {
    const dirAbs = path.join(ROOT, p.dir);
    const dirMissing = !fs.existsSync(dirAbs);
    const pkgPath = path.join(dirAbs, 'package.json');
    let localVersion = null; let pkgError = '';
    if (fs.existsSync(pkgPath)) {
      try { localVersion = JSON.parse(fs.readFileSync(pkgPath, 'utf8')).version || null; }
      catch (e) { pkgError = `package.json 解析失败：${String(e.message || e)}`; }
    } else { pkgError = 'package.json 不存在'; }
    let dirtyCount = 0;
    try {
      const s = git(['status', '--porcelain', '--ignore-submodules', '--', p.dir]);
      dirtyCount = s ? s.split(/\r?\n/).filter(Boolean).length : 0;
    } catch { /* ignore */ }

    const slug = `${GIT_OWNER}__${GIT_REPO}--${p.dir}`;
    const prevP = prevByName.get(p.name);

    /* GitHub master 上的版本 */
    let remoteVersion = null; let remoteStale = false; let remoteError = '';
    if (OFFLINE || netDown) {
      if (prevP && prevP.remoteVersion) { remoteVersion = prevP.remoteVersion; remoteStale = true; }
      remoteError = '网络不可用';
    } else {
      const raw = await http(`https://raw.githubusercontent.com/${GIT_OWNER}/${GIT_REPO}/${BRANCH}/${encodeURIComponent(p.dir)}/package.json?t=${Date.now()}`, {});
      if (raw.ok) {
        try { remoteVersion = JSON.parse(raw.text).version || null; } catch { remoteError = '远端 package.json 解析失败'; }
      } else if (raw.status === 404) {
        remoteVersion = null; // 明确：master 上没有这个目录/包
      } else {
        remoteError = raw.error || `HTTP ${raw.status}`;
        if (prevP && prevP.remoteVersion) { remoteVersion = prevP.remoteVersion; remoteStale = true; }
      }
    }

    /* 市场条目是否已收录 */
    let marketEntry = null; let marketStale = false; let marketError = '';
    if (OFFLINE || netDown) {
      marketEntry = prevP && typeof prevP.marketEntry === 'boolean' ? prevP.marketEntry : null;
      marketStale = marketEntry !== null; marketError = '网络不可用';
    } else {
      const ent = await http(`https://raw.githubusercontent.com/${MARKET_OWNER}/${MARKET_REPO}/${MARKET_BRANCH}/data/plugins/${slug}.yml?t=${Date.now()}`, {});
      if (ent.ok) marketEntry = true;
      else if (ent.status === 404) marketEntry = false;
      else {
        marketError = ent.error || `HTTP ${ent.status}`;
        marketEntry = prevP && typeof prevP.marketEntry === 'boolean' ? prevP.marketEntry : null;
        marketStale = marketEntry !== null;
      }
    }

    const mine = prs.filter((pr) => Array.isArray(pr.dirs) && pr.dirs.includes(p.dir));
    const openPrs = mine.filter((pr) => pr.state === 'open').sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    const mergedPrs = mine.filter((pr) => pr.mergedAt).sort((a, b) => String(b.mergedAt).localeCompare(String(a.mergedAt)));
    const openPr = openPrs[0] || null;
    const latestMerged = mergedPrs[0] || null;
    const submittedVersion = openPr ? (openPr.versionAtCreate && openPr.versionAtCreate[p.dir]) || null : null;

    const issues = [];
    if (dirMissing) issues.push('本地目录缺失（可能正在改名/迁移）');
    if (!dirMissing && !localVersion) issues.push(pkgError || 'package.json 不存在');
    if (p.listed && !p.listedVersion) issues.push('list.json 未记录版本');
    if (localVersion && p.listedVersion && localVersion !== p.listedVersion) issues.push(`list.json ${p.listedVersion} ≠ 本地 package.json ${localVersion}`);
    if (!p.listed) issues.push('未登记到 list.json');
    if (dirtyCount > 0) issues.push(`工作区有 ${dirtyCount} 处未提交改动`);
    if (!dirMissing && localVersion && remoteVersion && localVersion !== remoteVersion) issues.push(`本地 ${localVersion} ≠ GitHub master ${remoteVersion}`);
    if (!dirMissing && localVersion && remoteVersion === null && !remoteError) issues.push('GitHub master 上还没有这个插件（未推送）');
    if (remoteStale) issues.push('GitHub master 版本沿用了上次结果（本次读取失败）');
    if (marketEntry === false) issues.push('尚未收录到 DSH 市场（awesome-dsh-plugin 无条目）');
    if (marketStale) issues.push('市场条目状态沿用了上次结果（本次读取失败）');
    if (openPr) issues.push(`市场 PR #${openPr.number} 待合并（${openPr.mergeableState || '状态未知'}）`);

    outPlugins.push({
      name: p.name, dir: p.dir, listed: p.listed, listedVersion: p.listedVersion,
      dirMissing, localVersion, pkgError, dirtyCount,
      remoteVersion, remoteStale, remoteError,
      marketEntry, marketStale, marketError,
      openPr, openPrs, mergedPrs, latestMerged, submittedVersion,
      issues,
    });
  }

  /* ---------- 汇总 ---------- */
  const listedPlugins = outPlugins.filter((p) => p.listed);
  const marketListed = outPlugins.filter((p) => p.marketEntry === true);
  const missingMarket = outPlugins.filter((p) => p.marketEntry === false);
  const pendingPrs = prs.filter((pr) => pr.state === 'open');
  const mismatched = outPlugins.filter((p) => !p.dirMissing && p.localVersion && p.remoteVersion && p.localVersion !== p.remoteVersion);
  const missingLocal = outPlugins.filter((p) => p.dirMissing || !p.localVersion);
  const aheadText = ahead === null ? '—' : `${ahead} 领先 / ${behind} 落后`;

  const summary = {
    totalPlugins: outPlugins.length,
    listedActive: listedPlugins.length,
    marketListed: marketListed.length,
    missingMarket: missingMarket.map((p) => p.name),
    pendingPrs: pendingPrs.map((pr) => ({ number: pr.number, title: pr.title, mergeableState: pr.mergeableState, checks: pr.checks ? pr.checks.text : null })),
    versionMismatch: mismatched.map((p) => ({ name: p.name, local: p.localVersion, master: p.remoteVersion })),
    missingLocal: missingLocal.map((p) => p.name),
    unlisted: outPlugins.filter((p) => !p.listed).map((p) => p.name),
  };
  const runHistory = { at: nowIso, localHead: shortSha(localHead), remoteHead: shortSha(remoteHead), ahead, behind, marketListed: marketListed.length, total: outPlugins.length, openPrs: pendingPrs.map((p) => p.number) };
  const history = [ ...((prev && prev.history) || []), runHistory ].slice(-90);

  const state = {
    schema: 1,
    updatedAt: nowIso,
    repo: `${GIT_OWNER}/${GIT_REPO}`,
    branch: BRANCH,
    task: { name: TASK_NAME, schedule: SCHEDULE },
    offline: OFFLINE,
    fetchOk, fetchError,
    netDown,
    localHead, remoteHead, remoteHeadStale, ahead, behind,
    summary,
    prs,
    prError: prError || null,
    prStale,
    plugins: outPlugins,
    history,
  };
  writeFileAtomic(OUT_JSON, JSON.stringify(state, null, 2) + '\n');

  /* ---------- Markdown（给人看） ---------- */
  const lines = [];
  lines.push('# DSH 插件发布状态');
  lines.push('');
  lines.push(`> 由 \`tools/release-status.mjs\` 纯脚本生成，不调用模型、不消耗 token。计划任务：**${TASK_NAME}**，${SCHEDULE}。`);
  lines.push(`> 上次运行：**${fmtDate(nowIso)}**（Asia/Shanghai）  `);
  lines.push(`> 手动立即刷新：\`powershell -NoProfile -ExecutionPolicy Bypass -File C:\\dsh\\dw-plugin\\tools\\release-status-task.ps1\``);
  lines.push('');
  lines.push('## 结论');
  lines.push('');
  const headline = [];
  headline.push(`GitHub master = \`${shortSha(remoteHead)}\`${remoteHeadStale ? '（沿用上次）' : ''}；本地 HEAD = \`${shortSha(localHead)}\`（${aheadText}）。`);
  headline.push(`插件 ${outPlugins.length} 个：已收录 DSH 市场 ${marketListed.length} 个，未收录 ${missingMarket.length} 个${missingMarket.length ? '（' + missingMarket.map((p) => p.name).join('、') + '）' : ''}。`);
  if (pendingPrs.length) {
    for (const pr of pendingPrs) {
      const st = [pr.mergeableState ? `mergeable=${pr.mergeableState}` : null, pr.checks ? `检查 ${pr.checks.text}` : null].filter(Boolean).join('，');
      headline.push(`待合并市场 PR：[#${pr.number}](${pr.htmlUrl}) ${pr.title}（${st || '状态未知'}）`);
    }
  } else if (!prStale && !prError) headline.push('当前没有待合并的市场 PR。');
  if (mismatched.length) headline.push(`版本不一致（本地 ≠ GitHub master）：${mismatched.map((p) => `${p.name} ${p.localVersion}→${p.remoteVersion}`).join('；')}。`);
  if (summary.unlisted.length) headline.push(`未登记到 list.json 的插件目录：${summary.unlisted.join('、')}。`);
  if (summary.missingLocal.length) headline.push(`本地缺失/无 package.json：${summary.missingLocal.join('、')}。`);
  if (fetchOk === false) headline.push(`git fetch 失败${remoteHead && !remoteHeadStale ? '（已改用 GitHub API 读取 master，远端版本仍按最新读取）' : ''}：${fetchError}`);
  if (prError) headline.push(`PR 查询失败：${prError}${prStale ? '（沿用上次 PR 结果）' : ''}`);
  if (netDown) headline.push('本次网络不可用或超时：远端数据沿用上次 JSON，详见下方「沿用上次」标记。');
  for (const h of headline) lines.push(`- ${h}`);
  lines.push('');
  lines.push('**读法（重要）**：awesome-dsh-plugin 条目只写 `url / name / category / description`，**不锁定版本**；dshmarket 打开卡片/检查更新时读的是 **GitHub master 上该插件的 `package.json`**。所以「市场当前可见」= 已收录时的 GitHub master 版本；条目 PR 的「提交/合并时版本」记录的是当时插件版本，只用于对照「条目是哪一版时收录/改描述的」。');
  lines.push('');
  lines.push('## 发布状态表');
  lines.push('');
  lines.push('| 插件 | 本地最新 | 已推送 GitHub master | 提交给市场（待审 PR，提交时版本） | 已合并 PR（合并时版本） | 市场当前可见 | 需要留意 |');
  lines.push('|---|---|---|---|---|---|---|');
  for (const p of outPlugins) {
    const localCell = p.dirMissing ? '目录缺失' : (p.localVersion ? p.localVersion + (p.dirtyCount > 0 ? `（未提交 ${p.dirtyCount}）` : '') : '无 package.json');
    const masterCell = p.remoteVersion ? p.remoteVersion + (p.remoteStale ? '（沿用上次）' : '') : (p.remoteError || p.remoteStale ? '读取失败' : '未推送');
    const openCell = p.openPr
      ? `[#${p.openPr.number}](${p.openPr.htmlUrl}) 待合并（${p.submittedVersion || '—'}）`
      : (prStale ? '—（沿上次）' : '—');
    const mergedCell = p.latestMerged
      ? `[#${p.latestMerged.number}](${p.latestMerged.htmlUrl}) ${fmtDate(p.latestMerged.mergedAt).slice(0, 10)}（${(p.latestMerged.versionAtMerge || {})[p.dir] || '—'}）`
      : '—';
    const marketCell = p.marketEntry === true
      ? `${p.remoteVersion || '—'}${p.marketStale ? '（沿上次）' : ''}`
      : (p.marketEntry === false ? '未收录' : '查询失败');
    const note = p.issues.length ? p.issues.join('；') : '正常';
    lines.push(`| ${cell(p.name)}${p.listed ? '' : ' ⚠未登记'} | ${cell(localCell)} | ${cell(masterCell)} | ${cell(openCell)} | ${cell(mergedCell)} | ${cell(marketCell)} | ${cell(note)} |`);
  }
  lines.push('');
  if (prStale) lines.push('> ⚠ 市场 PR 数据本次未取到，沿用上次 JSON 的结果。');
  lines.push('');
  lines.push('## 口径说明');
  lines.push('');
  lines.push('1. **本地最新版本**：`list.json` 里 `status=active` 的插件 + 顶层 `dsh-*` 中声明了 `dsh.bundle` 的包，读各自 `package.json`；括号里的「未提交 N」是 `git status` 该目录的改动条数。');
  lines.push('2. **已推送 GitHub master**：`raw.githubusercontent.com/.../master/<插件>/package.json` 的版本；`master` 提交见结论段的短 SHA。');
  lines.push('3. **提交给市场的版本（待审 PR）**：`mengfanchun2017` 在 awesome-dsh-plugin 里开的、改了 `data/plugins/...--<插件>.yml` 的 open PR；版本 = PR `created_at` 当时 `origin/master` 上该插件的 `package.json` 版本。');
  lines.push('4. **已合并 PR 的版本**：同上，取 `merged_at` 当时 `origin/master` 上的版本。PR 只改条目 YAML，不改插件代码，所以它和你当天的最新版本可能不同——这是历史对照，不是「市场只给旧版」。');
  lines.push('5. **市场当前可见**：条目已收录 → 读 GitHub master 当前版本；条目未收录 → `未收录`。市场目录每日构建，刚推的新版本可能滞后一天，dshmarket 会按 GitHub 的最新 package.json 判定更新。');
  lines.push('');
  lines.push('## 最近运行');
  lines.push('');
  lines.push('| 时间 | 本地 HEAD | master | 领先/落后 | 市场已收录/总插件 | 待审 PR |');
  lines.push('|---|---|---|---|---|---|');
  for (const h of history.slice(-10).reverse()) {
    lines.push(`| ${cell(fmtDate(h.at))} | \`${cell(h.localHead)}\` | \`${cell(h.remoteHead)}\` | ${cell(h.ahead === null ? '—' : h.ahead + '/' + h.behind)} | ${h.marketListed}/${h.total} | ${h.openPrs && h.openPrs.length ? h.openPrs.map((n) => '#' + n).join(' ') : '—'} |`);
  }
  lines.push('');
  lines.push(`状态 JSON：\`release-status.json\`；运行日志：\`${LOG}\`。`);
  lines.push('');
  writeFileAtomic(OUT_MD, lines.join('\n'));

  logLine(`OK plugins=${outPlugins.length} market=${marketListed.length} openPrs=${pendingPrs.length} local=${shortSha(localHead)} remote=${shortSha(remoteHead)} fetchOk=${fetchOk} netDown=${netDown}`);
  console.log(`release-status updated: ${OUT_MD}`);
  console.log(`  plugins=${outPlugins.length} marketListed=${marketListed.length} openPrs=${pendingPrs.length} local=${shortSha(localHead)} remote=${shortSha(remoteHead)}`);
  for (const p of outPlugins) {
    console.log(`  - ${p.name}: local=${p.dirMissing ? '(missing)' : (p.localVersion || '?')} master=${p.remoteVersion || '—'} market=${p.marketEntry === true ? 'listed' : (p.marketEntry === false ? 'NOT listed' : 'unknown')} openPR=${p.openPr ? '#' + p.openPr.number : '—'} mergedPR=${p.latestMerged ? '#' + p.latestMerged.number + ' @ ' + ((p.latestMerged.versionAtMerge || {})[p.dir] || '?') : '—'} issues=${p.issues.length}`);
  }
}

main().catch((e) => {
  logLine(`FATAL ${String((e && e.stack) || e)}`);
  console.error('release-status failed:', e);
  process.exitCode = 1;
});
