/* 统一目标表回归（0.27.0，ADR-054）——纯函数，真跑 mergeConfig / buildTargets。 */
'use strict';
const assert = require('assert');
const path = require('path');
const { pathToFileURL } = require('url');
let pass = 0;
function ok(name, cond, detail) { if (!cond) { console.error('FAIL ' + name + (detail ? ' — ' + detail : '')); process.exitCode = 1; throw new Error(name); } pass++; console.log('  ok   ' + name); }

(async () => {
  const mod = await import(pathToFileURL(path.join(__dirname, '..', 'lib', 'index.js')).href);
  const T = mod.__test;
  console.log('\nA. buildTargets：同路径合并');
  const built = T.buildTargets(
    [{ name: 'dw-plugin', path: 'C:\\dsh\\dw-plugin' }, { name: 'meshwork', path: 'C:\\dsh\\meshwork' }],
    [
      { id: 'dshwp-plugin', path: 'C:\\dsh\\dw-plugin', enabled: true },
      { id: 'meshwork', path: 'C:\\dsh\\meshwork', enabled: false },
      { id: 'external', path: 'C:\\other\\external', enabled: true },
    ],
  );
  ok('三行（两个工作区 + 一个外部仓库）', built.length === 3, JSON.stringify(built));
  const plug = built.find(t => t.path === 'C:\\dsh\\dw-plugin');
  ok('同路径名字以工作区注册名为准（dshwp-plugin → dw-plugin）', plug && plug.name === 'dw-plugin', JSON.stringify(plug));
  ok('同路径同时保留 workspace=true 与 repo=true', plug.workspace === true && plug.repo === true);
  const mesh = built.find(t => t.path === 'C:\\dsh\\meshwork');
  ok('仓库停用状态 enabled=false 保留', mesh && mesh.enabled === false, JSON.stringify(mesh));
  const ext = built.find(t => t.path === 'C:\\other\\external');
  ok('仅代码仓库的行 workspace=false / repo=true', ext && ext.workspace === false && ext.repo === true);

  console.log('\nB. mergeConfig(targets)：一次写两张旧表');
  const next = T.mergeConfig({}, {
    workspaceRoot: 'C:\\dsh',
    targets: [
      { name: 'dentalsys', path: 'C:\\dsh\\dentalsys', workspace: true, repo: true, enabled: true },
      { name: 'meshwork', path: 'C:\\dsh\\meshwork', workspace: true, repo: true, enabled: true },
      { name: 'external', path: 'C:\\other\\external', workspace: false, repo: true, enabled: false },
      { name: 'relative', path: 'not\\absolute', workspace: true, repo: true },
    ],
  });
  ok('workspaceMap 只收 workspace=true 的绝对路径', next.workspaceMap.length === 2 && next.workspaceMap.map(x => x.name).join(',') === 'dentalsys,meshwork', JSON.stringify(next.workspaceMap));
  ok('codeRepos 收 repo=true 的，id 与统一表名称一致', next.codeRepos.length === 3 && next.codeRepos.map(x => x.id).join(',') === 'dentalsys,meshwork,external', JSON.stringify(next.codeRepos));
  ok('codeRepos 保留 enabled=false', next.codeRepos.find(x => x.id === 'external').enabled === false);
  ok('相对路径不入表', !next.targets.some(t => t.name === 'relative'));
  ok('保存后的 targets 三行', next.targets.length === 3, JSON.stringify(next.targets));

  console.log('\nC. 旧配置反向派生 + 局部 PATCH 不清空');
  const legacy = T.mergeConfig({}, {
    workspaceMap: [{ name: 'dw-plugin', path: 'C:\\dsh\\dw-plugin' }],
    codeRepos: [{ id: 'dshwp-plugin', path: 'C:\\dsh\\dw-plugin', enabled: true }],
  });
  ok('旧配置读出来自动有 targets（一行同路径）', legacy.targets.length === 1 && legacy.targets[0].name === 'dw-plugin' && legacy.targets[0].repo === true, JSON.stringify(legacy.targets));
  const partial = T.mergeConfig(legacy, { idlePushMinutes: 5 });
  ok('局部 PATCH 不清空 targets / workspaceMap / codeRepos',
    partial.targets.length === 1 && partial.workspaceMap.length === 1 && partial.codeRepos.length === 1);
  const renamed = T.mergeConfig(legacy, { targets: [{ name: 'dw-plugin', path: 'C:\\dsh\\dw-plugin', workspace: true, repo: true, enabled: true }] });
  ok('经统一表保存后旧 codeRepo id 对齐为工作区名', renamed.codeRepos[0].id === 'dw-plugin', JSON.stringify(renamed.codeRepos));

  console.log('\nD. 重复与脏数据');
  const dup = T.normalizeTargets([
    { name: 'a', path: 'C:\\dsh\\a', workspace: true, repo: true },
    { name: 'a-dup', path: 'C:/dsh/A/', workspace: true, repo: true },
    { name: '', path: 'C:\\dsh\\b', workspace: true, repo: true },
    null,
  ], 'C:\\dsh');
  ok('同路径大小写/斜杠不同只留第一条', dup.length === 2 && dup[0].name === 'a', JSON.stringify(dup));
  ok('名称留空时取目录名', dup.some(t => t.name === 'b'));
  const repoIds = T.normalizeCodeRepos([
    { path: 'C:\\dsh\\x\\repo' }, { path: 'C:\\dsh\\y\\repo' },
  ]).map(r => r.id);
  ok('同名不同路径的代码仓库 id 不丢', repoIds.length === 2 && repoIds[0] !== repoIds[1], JSON.stringify(repoIds));

  console.log(`\nUNIFIED_TARGETS_OK (${pass} assertions)`);
})().catch(e => { console.error(e && e.stack || e); process.exit(1); });
