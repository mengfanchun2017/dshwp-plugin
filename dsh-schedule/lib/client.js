(function () {
  'use strict';

  const ID = 'dsh-schedule';
  const NS = 'dsh-schedule';
  const API = '/api/dsh-schedule';
  const PATCH_KEY = Symbol.for('dsh-schedule.submit-patch.v1');
  const POLL_MS = 2000;
  const REQUEST_TIMEOUT_MS = 10000;
  let React = null;

  // 常用排期：1 分钟用于测试，10 分钟备用，12:01 / 18:01 对应两个闲时的开始。
  const QUICK_CHOICES = [
    { id: 'quick1', mode: 'minutes', minutes: 1 },
    { id: 'quick10', mode: 'minutes', minutes: 10 },
    { id: 'quickNoon', mode: 'today', hour: 12, minute: 1 },
    { id: 'quickEvening', mode: 'today', hour: 18, minute: 1 },
  ];

  const zh = {
    trigger: '定时',
    triggerTitle: '定时发送：选择发送时间',
    triggerPendingTitle: '有定时消息，点击查看或管理。下一条：{time}',
    triggerPending: '已定时 · {time}',
    triggerPendingMulti: '{n} 条已定时',
    triggerPendingFailed: '{n} 条未发送',
    armedTitle: '定时发送已开启，到点才发送。点击修改时间：{time}',
    scheduling: '正在定时…',
    disarm: '关闭定时发送',
    panelTitle: '定时发送',
    panelHint: '开启后，点发送只会排期；到点才把原文作为你的消息送入对话。',
    quick1: '1 分钟后',
    quick10: '10 分钟后',
    quickNoon: '今天 12:01',
    quickEvening: '今天 18:01',
    customLabel: '指定时间',
    confirm: '启用定时',
    update: '改用这个时间',
    close: '关闭',
    timezone: '时区：{zone}',
    panelJobsTitle: '已排期的消息',
    jobWaiting: '等待发送',
    jobFailed: '发送失败，可点 × 移除',
    jobFailedTitle: '宿主返回：{reason}',
    cancelJob: '取消这条定时消息',
    cancelJobAria: '取消 {time} 的定时消息',
    dockArmed: '定时发送已开启',
    dockArmedHint: '点发送只会排期：{text}',
    dockArmedEmpty: '点发送只会排期，输入消息后生效',
    dockPending: '定时消息',
    dockNext: '下一条 {time}',
    pendingCount: '定时消息 {n} 条',
    failedSummary: '{n} 条定时消息未发送',
    mixedSummary: '定时消息 {n} 条 · {failed} 条未发送',
    cancel: '取消',
    dismiss: '知道了',
    noDraft: '等待输入消息…',
    expiredShort: '时间已过',
    errOnlyPlain: '定时发送仅支持普通文本。请先移除附件或引用，再点发送。',
    errCommand: '定时发送不支持命令。请先关闭定时，或改成普通文本。',
    errEmpty: '没有可发送的消息。',
    errNotFuture: '时间已过，请重新选择。',
    errInvalidTime: '时间格式无效，请重新选择。',
    errSession: '当前对话不可用，无法定时发送。',
    errUnavailable: '定时服务暂不可用；消息仍留在输入框，请稍后重试。',
    errNetwork: '没有连上后台，消息仍留在输入框，请重试。',
    errFailed: '定时失败：{reason}',
    errCancel: '取消失败：{reason}',
  };

  const en = {
    trigger: 'Schedule',
    triggerTitle: 'Schedule send: choose a send time',
    triggerPendingTitle: 'Scheduled messages; click to view or manage. Next: {time}',
    triggerPending: 'Scheduled · {time}',
    triggerPendingMulti: '{n} scheduled',
    triggerPendingFailed: '{n} not sent',
    armedTitle: 'Schedule send is on; the message is delivered at the chosen time. Click to change: {time}',
    scheduling: 'Scheduling…',
    disarm: 'Turn off schedule send',
    panelTitle: 'Schedule send',
    panelHint: 'When on, Send only schedules the message. At the chosen time, the original text is delivered to this conversation.',
    quick1: 'In 1 minute',
    quick10: 'In 10 minutes',
    quickNoon: 'Today 12:01',
    quickEvening: 'Today 18:01',
    customLabel: 'Pick a time',
    confirm: 'Schedule send',
    update: 'Use this time',
    close: 'Close',
    timezone: 'Time zone: {zone}',
    panelJobsTitle: 'Scheduled messages',
    jobWaiting: 'Waiting to send',
    jobFailed: 'Not sent; click × to remove',
    jobFailedTitle: 'Host reported: {reason}',
    cancelJob: 'Cancel this scheduled message',
    cancelJobAria: 'Cancel scheduled message for {time}',
    dockArmed: 'Schedule send is on',
    dockArmedHint: 'Send only schedules: {text}',
    dockArmedEmpty: 'Send only schedules; type a message to use it',
    dockPending: 'Scheduled',
    dockNext: 'next {time}',
    pendingCount: '{n} scheduled messages',
    failedSummary: '{n} scheduled messages not sent',
    mixedSummary: '{n} scheduled · {failed} not sent',
    cancel: 'Cancel',
    dismiss: 'Dismiss',
    noDraft: 'Waiting for a message…',
    expiredShort: 'Time passed',
    errOnlyPlain: 'Schedule send supports plain text only. Remove attachments or references, then press Send.',
    errCommand: 'Commands cannot be scheduled. Turn off schedule send or use plain text.',
    errEmpty: 'There is no message to send.',
    errNotFuture: 'That time has passed. Pick a future time.',
    errInvalidTime: 'That time is not valid. Pick a time again.',
    errSession: 'This conversation is unavailable, so it cannot be scheduled.',
    errUnavailable: 'The scheduling service is unavailable; the message is still in the input. Try again shortly.',
    errNetwork: 'Could not reach the host; the message is still in the input. Try again.',
    errFailed: 'Could not schedule: {reason}',
    errCancel: 'Could not cancel: {reason}',
  };

  const CSS = [
    '.sds-root{display:inline-flex;align-items:center;gap:2px;flex:none;vertical-align:middle}',
    '.sds-btn,.sds-pill,.sds-clear,.sds-icon,.sds-dock-link,.sds-dock-x{font-family:inherit}',
    '.sds-btn{display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 7px;border:1px solid transparent;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1;white-space:nowrap;cursor:pointer;transition:background .12s ease,color .12s ease,border-color .12s ease}',
    '.sds-btn:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent);color:var(--dsw-alias-label-primary)}',
    '.sds-btn[aria-expanded="true"]{background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent);color:var(--dsw-alias-label-primary)}',
    '.sds-btn-pending{color:var(--dsw-alias-brand-primary)}',
    '.sds-btn-pending:hover:not(:disabled){color:var(--dsw-alias-brand-primary)}',
    '.sds-btn-attention,.sds-btn-attention:hover:not(:disabled){color:var(--dsw-alias-state-error-primary)}',
    '.sds-btn:focus-visible,.sds-pill:focus-visible,.sds-clear:focus-visible,.sds-icon:focus-visible,.sds-chip:focus-visible,.sds-link:focus-visible,.sds-primary:focus-visible,.sds-input:focus-visible,.sds-dock-link:focus-visible,.sds-dock-x:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
    '.sds-armed{gap:1px}',
    '.sds-pill{display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 5px 0 8px;border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l1));border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,transparent);color:var(--dsw-alias-brand-primary);font-size:12px;font-weight:500;line-height:1;white-space:nowrap;cursor:pointer;font-variant-numeric:tabular-nums}',
    '.sds-pill:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-brand-primary) 14%,transparent)}',
    '.sds-clear{display:inline-flex;align-items:center;justify-content:center;width:20px;height:28px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer}',
    '.sds-clear:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);color:var(--dsw-alias-label-secondary)}',
    '.sds-btn:disabled,.sds-pill:disabled,.sds-clear:disabled,.sds-icon:disabled,.sds-chip:disabled,.sds-link:disabled,.sds-primary:disabled,.sds-dock-link:disabled,.sds-dock-x:disabled{opacity:.55;cursor:default}',
    '.sds-panel{box-sizing:border-box;position:fixed;z-index:1300;padding:13px;display:flex;flex-direction:column;gap:10px;overflow-y:auto;border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:13px;line-height:1.4;box-shadow:0 12px 32px color-mix(in srgb,var(--dsw-alias-label-primary) 14%,transparent)}',
    '.sds-head{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:24px}',
    '.sds-title{font-size:14px;font-weight:600;color:var(--dsw-alias-label-primary)}',
    '.sds-hint{margin:0;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.55}',
    '.sds-quick{display:flex;flex-wrap:wrap;gap:6px}',
    '.sds-chip{height:28px;padding:0 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1;cursor:pointer}',
    '.sds-chip:hover:not(:disabled){border-color:var(--dsw-alias-border-l2);background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent);color:var(--dsw-alias-label-primary)}',
    '.sds-field{display:flex;flex-direction:column;gap:6px}',
    '.sds-label{font-size:12px;color:var(--dsw-alias-label-secondary)}',
    '.sds-input{box-sizing:border-box;width:100%;height:34px;padding:0 9px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:13px;color-scheme:light dark}',
    '.sds-meta{font-size:11px;line-height:1.4;color:var(--dsw-alias-label-tertiary)}',
    '.sds-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px}',
    '.sds-link{margin-right:auto;padding:5px 6px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:12px;cursor:pointer}',
    '.sds-link:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent);color:var(--dsw-alias-label-primary)}',
    '.sds-primary{height:32px;padding:0 14px;border:0;border-radius:8px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-size:13px;font-weight:500;line-height:1;cursor:pointer}',
    '.sds-primary:hover:not(:disabled){filter:brightness(1.07)}',
    '.sds-icon{display:inline-flex;align-items:center;justify-content:center;flex:none;width:24px;height:24px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer}',
    '.sds-icon:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);color:var(--dsw-alias-label-secondary)}',
    '.sds-error{padding:6px 8px;border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 9%,transparent);color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:1.45;overflow-wrap:anywhere}',
    '.sds-jobs{display:flex;flex-direction:column;gap:6px;max-height:220px;overflow-y:auto;padding-top:10px;border-top:1px solid var(--dsw-alias-border-l1)}',
    '.sds-jobs-title{font-size:12px;color:var(--dsw-alias-label-secondary)}',
    '.sds-job{display:flex;align-items:flex-start;gap:8px;padding:6px 8px;border-radius:8px;background:var(--dsw-alias-bg-layer-1)}',
    '.sds-job-main{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}',
    '.sds-job-top{display:flex;align-items:center;gap:6px;font-size:12px}',
    '.sds-job-time{font-weight:500;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums}',
    '.sds-job-state{font-size:11px;color:var(--dsw-alias-label-tertiary)}',
    '.sds-job-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;color:var(--dsw-alias-label-secondary)}',
    '.sds-job-failed .sds-job-state,.sds-job-failed .sds-job-text{color:var(--dsw-alias-state-error-primary)}',
    '.sds-dock{display:inline-flex;align-items:center;flex-wrap:wrap;gap:3px 7px;min-width:0;max-width:100%;font-family:inherit;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}',
    '.sds-dock-item{display:inline-flex;align-items:center;gap:2px;min-width:0;max-width:100%}',
    '.sds-dock-link{display:inline-flex;align-items:center;gap:4px;min-width:0;max-width:100%;height:24px;padding:0 4px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px;cursor:pointer;text-align:left}',
    '.sds-dock-link:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent);color:var(--dsw-alias-label-secondary)}',
    '.sds-dock-armed .sds-dock-link{color:var(--dsw-alias-label-secondary)}',
    '.sds-dock-armed .sds-dock-clock{color:var(--dsw-alias-brand-primary)}',
    '.sds-dock-strong{white-space:nowrap;font-weight:500}',
    '.sds-dock-sep{opacity:.55;white-space:nowrap}',
    '.sds-dock-text{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.92}',
    '.sds-dock-clock{display:inline-flex;align-items:center;flex:none}',
    '.sds-dock-x,.sds-dock-notice-x{display:inline-flex;align-items:center;justify-content:center;flex:none;width:20px;height:20px;padding:0;border:0;border-radius:5px;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer}',
    '.sds-dock-x:hover:not(:disabled),.sds-dock-notice-x:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);color:var(--dsw-alias-label-secondary)}',
    '.sds-dock-notice{display:inline-flex;align-items:flex-start;gap:2px;min-width:0;max-width:100%;color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:18px}',
    '.sds-dock-notice-text{min-width:0;overflow-wrap:anywhere}',
  ].join('');

  function pad2(value) {
    return String(value).padStart(2, '0');
  }

  function roundUpMinute(ms) {
    return Math.ceil(ms / 60000) * 60000;
  }

  function nextQuickDue(minutes) {
    return roundUpMinute(Date.now() + minutes * 60000);
  }
  function quickDueMs(choice, nowMs) {
    if (choice.mode === 'minutes') return roundUpMinute(nowMs + choice.minutes * 60000);
    const now = new Date(nowMs);
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), choice.hour, choice.minute, 0, 0).getTime();
    // “今天 12:01 / 18:01” 只在当天该时刻尚未过去时有效；过了就不安排到明天。
    return target > nowMs + 500 ? target : NaN;
  }

  function defaultDue() {
    return nextQuickDue(5);
  }
  function toLocalInputValue(ms) {
    const d = new Date(ms);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function fromLocalInputValue(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(value || ''));
    if (!match) return NaN;
    const y = Number(match[1]);
    const mo = Number(match[2]);
    const day = Number(match[3]);
    const hh = Number(match[4]);
    const mm = Number(match[5]);
    const ss = match[6] ? Number(match[6]) : 0;
    if (mo < 1 || mo > 12 || day < 1 || day > 31 || hh > 23 || mm > 59 || ss > 59) return NaN;
    const date = new Date(y, mo - 1, day, hh, mm, ss, 0);
    if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== day
      || date.getHours() !== hh || date.getMinutes() !== mm) return NaN;
    return date.getTime();
  }

  function formatDue(ms, lang, nowMs) {
    const d = new Date(ms);
    const n = new Date(nowMs ?? Date.now());
    const dayStart = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime();
    const dueStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const diffDays = Math.round((dueStart - dayStart) / 86400000);
    const clock = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    const zhMode = String(lang || '').toLowerCase().startsWith('zh');
    if (diffDays === 0) return `${zhMode ? '今天' : 'Today'} ${clock}`;
    if (diffDays === 1) return `${zhMode ? '明天' : 'Tomorrow'} ${clock}`;
    if (d.getFullYear() === n.getFullYear()) {
      return zhMode
        ? `${d.getMonth() + 1}月${d.getDate()}日 ${clock}`
        : `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} ${clock}`;
    }
    return zhMode
      ? `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${clock}`
      : `${d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })} ${clock}`;
  }

  function localTimeZone() {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  }

  function truncate(text, max) {
    const compact = String(text || '').replace(/\s+/g, ' ').trim();
    const chars = Array.from(compact);
    if (chars.length <= max) return compact;
    return `${chars.slice(0, Math.max(1, max - 1)).join('')}…`;
  }

  function clockIcon(size) {
    const s = size || 14;
    return React.createElement('svg', {
      viewBox: '0 0 16 16', width: s, height: s, fill: 'none', 'aria-hidden': true, style: { display: 'block' },
    },
      React.createElement('circle', { cx: 8, cy: 8, r: 6, stroke: 'currentColor', strokeWidth: 1.5 }),
      React.createElement('path', {
        d: 'M8 4.5V8l2.2 1.4', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round',
      }),
    );
  }

  function closeIcon(size) {
    const s = size || 14;
    return React.createElement('svg', {
      viewBox: '0 0 16 16', width: s, height: s, fill: 'none', 'aria-hidden': true, style: { display: 'block' },
    }, React.createElement('path', {
      d: 'M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round',
    }));
  }

  function fetchJson(rt, method, pathname, body) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    return fetch(`${API}${pathname}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      credentials: 'same-origin',
      cache: 'no-store',
      signal: controller.signal,
    }).then(async (response) => {
      let data = null;
      try { data = await response.json(); } catch { /* the status below carries the failure */ }
      if (!response.ok || !data || data.ok !== true) {
        const error = new Error((data && data.error) || `HTTP ${response.status}`);
        error.code = (data && data.code) || (response.status === 404 ? 'unavailable' : 'http');
        throw error;
      }
      return data;
    }).catch((error) => {
      if (error && error.name === 'AbortError') {
        const timeoutError = new Error('request timed out');
        timeoutError.code = 'network';
        throw timeoutError;
      }
      if (error && typeof error.code === 'string') throw error;
      const networkError = new Error((error && error.message) || 'network error');
      networkError.code = 'network';
      throw networkError;
    }).finally(() => clearTimeout(timeout));
  }

  function describeError(rt, error, cancel) {
    const code = error && typeof error === 'object' ? error.code : undefined;
    if (code === 'not_future') return rt.t('errNotFuture');
    if (code === 'invalid_time' || code === 'invalid_time_zone') return rt.t('errInvalidTime');
    if (code === 'empty_message' || code === 'too_long') return rt.t('errEmpty');
    if (code === 'invalid_session') return rt.t('errSession');
    if (code === 'network') return rt.t('errNetwork');
    if (code === 'unavailable' || code === 'not_found') return rt.t(cancel ? 'errCancel' : 'errUnavailable', { reason: rt.t('errUnavailable') });
    return rt.t(cancel ? 'errCancel' : 'errFailed', { reason: (error && error.message) || String(error || '') });
  }

  function upsertJob(jobs, job) {
    const next = (Array.isArray(jobs) ? jobs : []).filter(item => item && item.id !== job.id);
    next.push(job);
    next.sort((a, b) => a.dueAt - b.dueAt);
    return next;
  }

  function jobsSignature(jobs) {
    return JSON.stringify((Array.isArray(jobs) ? jobs : []).map(job => [
      job.id, job.dueAt, job.status, job.attempts ?? 0, job.text, job.lastError || '', job.nextAttemptAt || 0,
    ]));
  }

  function createRuntime(ctx) {
    const token = {};
    const translate = ctx.locale.bind(NS);
    const states = new Map();
    const listeners = new Map();
    const monitorCounts = new Map();
    const refreshFlight = new Map();
    const refreshQueued = new Set();
    const patched = new Map();
    let pollTimer = null;
    let disposed = false;
    let localeOff = null;

    const rt = {
      subscribe: null,
      attach: null,
      detach: null,
      get: null,
      arm: null,
      disarm: null,
      requestPanel: null,
      dismissNotice: null,
      cancelJob: null,
      refresh: null,
      dispose: null,
    };

    function language() {
      try { return ctx.locale.getLocale().active; } catch { return 'zh'; }
    }

    rt.t = (key, params) => translate(key, params);
    rt.lang = language;
    rt.formatDue = ms => formatDue(ms, language());

    function stateOf(sessionId) {
      let state = states.get(sessionId);
      if (!state) {
        state = {
          armed: null, jobs: [], notice: null, pending: false, canceling: [],
          loaded: false, panelNonce: 0,
        };
        states.set(sessionId, state);
      }
      return state;
    }

    function emit(sessionId) {
      const set = listeners.get(sessionId);
      if (!set || set.size === 0) return;
      for (const listener of [...set]) {
        try { listener(); } catch { /* a subscriber must not break the input control */ }
      }
    }

    function patchState(sessionId, patch) {
      states.set(sessionId, { ...stateOf(sessionId), ...patch });
      emit(sessionId);
    }

    rt.get = (sessionId) => stateOf(sessionId);

    rt.subscribe = (sessionId, listener) => {
      let set = listeners.get(sessionId);
      if (!set) {
        set = new Set();
        listeners.set(sessionId, set);
      }
      set.add(listener);
      return () => {
        set.delete(listener);
        if (set.size === 0) listeners.delete(sessionId);
      };
    };

    function patchSession(sessionId) {
      let conversation;
      try { conversation = ctx.get('conversation') ?? ctx.conversation; } catch { conversation = undefined; }
      if (!conversation || !conversation.input || typeof conversation.input.shell !== 'function') return;
      let shell;
      try { shell = conversation.input.shell(sessionId); } catch { return; }
      if (!shell || typeof shell.submit !== 'function' || !shell.state) return;
      const existing = shell[PATCH_KEY];
      if (existing && existing.runtimeToken === token) {
        patched.set(sessionId, existing);
        return;
      }
      if (existing) restoreShell(existing);

      const hadOwn = Object.prototype.hasOwnProperty.call(shell, 'submit');
      const original = shell.submit;
      const wrapped = function (...args) {
        if (disposed) return original.apply(this, args);
        const current = stateOf(sessionId);
        if (!current.armed) {
          if (current.pending) return undefined;
          return original.apply(this, args);
        }
        if (current.pending) return undefined;
        const snapshot = shell.state.getSnapshot();
        if (snapshot.phase !== 'plain') {
          if (snapshot.phase === 'claimed') {
            patchState(sessionId, { notice: { kind: 'error', text: rt.t('errCommand') } });
          }
          return undefined;
        }
        const attachmentCount = Array.isArray(snapshot.attachmentIds) ? snapshot.attachmentIds.length : 0;
        const draftText = typeof snapshot.draft === 'string' ? snapshot.draft : '';
        if (draftText.trim() === '' && attachmentCount === 0) {
          return original.apply(this, args);
        }
        if (attachmentCount > 0) {
          patchState(sessionId, { notice: { kind: 'error', text: rt.t('errOnlyPlain') } });
          return undefined;
        }
        let draftSnapshot = null;
        try { draftSnapshot = shell.draftSnapshot || null; } catch { draftSnapshot = null; }
        const hasReferences = Boolean(draftSnapshot && (
          (Array.isArray(draftSnapshot.references) && draftSnapshot.references.length > 0)
          || (Array.isArray(draftSnapshot.quotes) && draftSnapshot.quotes.length > 0)
        ));
        const isCommand = Boolean((draftSnapshot && draftSnapshot.command) || draftText.trimStart().startsWith('/'));
        if (isCommand) {
          patchState(sessionId, { notice: { kind: 'error', text: rt.t('errCommand') } });
          return undefined;
        }
        if (hasReferences) {
          patchState(sessionId, { notice: { kind: 'error', text: rt.t('errOnlyPlain') } });
          return undefined;
        }
        if (current.armed.dueAt <= Date.now() + 500) {
          patchState(sessionId, { notice: { kind: 'error', text: rt.t('errNotFuture') } });
          return undefined;
        }
        void scheduleMessage(sessionId, shell, draftText, snapshot.draftRev);
        return undefined;
      };
      shell.submit = wrapped;
      const record = { shell, original, hadOwn, wrapped, runtimeToken: token };
      try {
        Object.defineProperty(shell, PATCH_KEY, {
          value: record, configurable: true, writable: true, enumerable: false,
        });
      } catch {
        shell[PATCH_KEY] = record;
      }
      patched.set(sessionId, record);
    }

    function restoreShell(record) {
      if (!record || !record.shell) return;
      const shell = record.shell;
      if (shell[PATCH_KEY] !== record) return;
      if (shell.submit === record.wrapped) {
        if (record.hadOwn) shell.submit = record.original;
        else delete shell.submit;
      }
      try { delete shell[PATCH_KEY]; } catch { shell[PATCH_KEY] = undefined; }
    }

    rt.refresh = async (sessionId) => {
      if (disposed || !sessionId) return;
      if (refreshFlight.has(sessionId)) {
        refreshQueued.add(sessionId);
        return;
      }
      refreshFlight.set(sessionId, true);
      try {
        const data = await fetchJson(rt, 'GET', `/status?sessionId=${encodeURIComponent(sessionId)}`);
        if (disposed) return;
        const incoming = Array.isArray(data.jobs) ? data.jobs : [];
        const current = stateOf(sessionId);
        if (!current.loaded || jobsSignature(current.jobs) !== jobsSignature(incoming)) {
          patchState(sessionId, { jobs: incoming, loaded: true });
        }
      } catch {
        // Silence transient polling failures. Explicit actions report failures.
      } finally {
        refreshFlight.delete(sessionId);
        if (refreshQueued.delete(sessionId) && !disposed) void rt.refresh(sessionId);
      }
    };

    function startPolling() {
      if (pollTimer !== null || disposed) return;
      pollTimer = setInterval(() => {
        for (const sessionId of [...monitorCounts.keys()]) void rt.refresh(sessionId);
      }, POLL_MS);
    }

    function stopPollingIfIdle() {
      if (monitorCounts.size > 0) return;
      if (pollTimer !== null) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
    }

    rt.attach = (sessionId) => {
      if (disposed || !sessionId) return;
      monitorCounts.set(sessionId, (monitorCounts.get(sessionId) || 0) + 1);
      patchSession(sessionId);
      startPolling();
      void rt.refresh(sessionId);
    };

    rt.detach = (sessionId) => {
      if (!sessionId) return;
      const count = monitorCounts.get(sessionId) || 0;
      if (count <= 1) monitorCounts.delete(sessionId);
      else monitorCounts.set(sessionId, count - 1);
      stopPollingIfIdle();
    };

    rt.arm = (sessionId, dueAt) => {
      if (disposed || !Number.isFinite(dueAt)) return false;
      const current = stateOf(sessionId);
      if (current.pending) return false;
      patchSession(sessionId);
      patchState(sessionId, { armed: { dueAt }, notice: null });
      return true;
    };

    rt.disarm = (sessionId) => {
      const current = stateOf(sessionId);
      if (current.pending) return false;
      patchState(sessionId, { armed: null, notice: null });
      return true;
    };

    rt.requestPanel = (sessionId) => {
      if (disposed) return;
      patchState(sessionId, { panelNonce: stateOf(sessionId).panelNonce + 1 });
    };

    rt.dismissNotice = (sessionId) => {
      patchState(sessionId, { notice: null });
    };

    function clearCommittedDraft(shell, sentText, sentRev) {
      let snapshot;
      try { snapshot = shell.state.getSnapshot(); } catch { return; }
      if (!snapshot || snapshot.phase !== 'plain') return;
      const currentText = typeof snapshot.draft === 'string' ? snapshot.draft : '';
      try {
        if (snapshot.draftRev === sentRev && currentText === sentText) shell.setDraft('');
        else if (sentText !== '' && currentText.startsWith(sentText)) shell.setDraft(currentText.slice(sentText.length));
      } catch { /* keep any newer draft if the editor has already moved */ }
    }

    async function scheduleMessage(sessionId, shell, text, rev) {
      const armed = stateOf(sessionId).armed;
      if (!armed) return;
      patchState(sessionId, { pending: true, notice: null });
      try {
        const data = await fetchJson(rt, 'POST', '/create', {
          sessionId,
          text,
          dueAt: new Date(armed.dueAt).toISOString(),
          timeZone: localTimeZone(),
        });
        if (disposed) return;
        clearCommittedDraft(shell, text, rev);
        patchState(sessionId, {
          pending: false,
          armed: null,
          notice: null,
          jobs: upsertJob(stateOf(sessionId).jobs, data.job),
        });
        void rt.refresh(sessionId);
      } catch (error) {
        if (disposed) return;
        patchState(sessionId, {
          pending: false,
          notice: { kind: 'error', text: describeError(rt, error, false) },
        });
      }
    }

    rt.cancelJob = async (sessionId, id) => {
      const current = stateOf(sessionId);
      if (!id || current.canceling.includes(id)) return;
      patchState(sessionId, { canceling: [...current.canceling, id], notice: null });
      try {
        await fetchJson(rt, 'POST', '/cancel', { id, sessionId });
        if (disposed) return;
        const next = stateOf(sessionId);
        patchState(sessionId, {
          jobs: next.jobs.filter(job => job.id !== id),
          canceling: next.canceling.filter(item => item !== id),
        });
        void rt.refresh(sessionId);
      } catch (error) {
        if (disposed) return;
        const next = stateOf(sessionId);
        patchState(sessionId, {
          canceling: next.canceling.filter(item => item !== id),
          notice: { kind: 'error', text: describeError(rt, error, true) },
        });
      }
    };

    rt.dispose = () => {
      if (disposed) return;
      disposed = true;
      if (pollTimer !== null) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
      if (localeOff) {
        try { localeOff(); } catch { /* ignore */ }
        localeOff = null;
      }
      for (const record of [...patched.values()]) restoreShell(record);
      patched.clear();
      monitorCounts.clear();
      refreshQueued.clear();
    };

    localeOff = ctx.locale.subscribe(() => {
      if (disposed) return;
      for (const sessionId of new Set([...listeners.keys(), ...monitorCounts.keys()])) emit(sessionId);
    });

    return rt;
  }

  let activeRuntime = null;

  function useRuntimeState(runtime, sessionId) {
    const [, setTick] = React.useState(0);
    React.useEffect(() => {
      if (!runtime || !sessionId) return undefined;
      return runtime.subscribe(sessionId, () => setTick(tick => (tick + 1) % 1000000));
    }, [runtime, sessionId]);
    return runtime && sessionId ? runtime.get(sessionId) : null;
  }

  function Toolbar(props) {
    const sessionId = props && props.sessionId;
    const useInput = props && props.useInput;
    const input = useInput(snapshot => snapshot);
    const Portal = props.useDocumentPortal();
    const state = useRuntimeState(activeRuntime, sessionId);
    const [open, setOpen] = React.useState(false);
    const [draftValue, setDraftValue] = React.useState(() => toLocalInputValue(defaultDue()));
    const [localError, setLocalError] = React.useState(null);
    const [position, setPosition] = React.useState(null);
    const [, setClockTick] = React.useState(0);
    const rootRef = React.useRef(null);
    const triggerRef = React.useRef(null);
    const panelRef = React.useRef(null);
    const lastNonce = React.useRef(state ? state.panelNonce : 0);
    const runtime = activeRuntime;

    React.useEffect(() => {
      if (!runtime || !sessionId) return undefined;
      runtime.attach(sessionId);
      return () => runtime.detach(sessionId);
    }, [runtime, sessionId]);

    const armedDueAt = state && state.armed ? state.armed.dueAt : null;
    React.useEffect(() => {
      if (armedDueAt == null) return undefined;
      const timer = setInterval(() => setClockTick(tick => (tick + 1) % 1000000), 1000);
      return () => clearInterval(timer);
    }, [armedDueAt]);

    React.useEffect(() => {
      if (!state) return;
      if (state.panelNonce !== lastNonce.current) {
        lastNonce.current = state.panelNonce;
        if (!state.pending) {
          setDraftValue(toLocalInputValue(state.armed ? state.armed.dueAt : defaultDue()));
          setLocalError(null);
          setOpen(true);
        }
      }
    }, [state && state.panelNonce, state && state.pending, state && state.armed]);

    const errorNotice = state && state.notice && state.notice.kind === 'error' ? state.notice : null;
    React.useEffect(() => {
      if (!errorNotice || (state && state.pending)) return;
      const armedTarget = state && state.armed && state.armed.dueAt > Date.now() + 500 ? state.armed.dueAt : defaultDue();
      setLocalError(null);
      setDraftValue(toLocalInputValue(armedTarget));
      setOpen(true);
    }, [errorNotice]);

    React.useEffect(() => {
      if (state && state.pending && open) setOpen(false);
    }, [state && state.pending, open]);

    React.useEffect(() => {
      if (!open) return undefined;
      const onPointerDown = (event) => {
        const target = event.target;
        if (rootRef.current && rootRef.current.contains(target)) return;
        if (panelRef.current && panelRef.current.contains(target)) return;
        setOpen(false);
      };
      const onKeyDown = (event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        setOpen(false);
        if (triggerRef.current) triggerRef.current.focus();
      };
      document.addEventListener('pointerdown', onPointerDown, true);
      document.addEventListener('keydown', onKeyDown, true);
      return () => {
        document.removeEventListener('pointerdown', onPointerDown, true);
        document.removeEventListener('keydown', onKeyDown, true);
      };
    }, [open]);

    React.useEffect(() => {
      if (!open) return undefined;
      const update = () => {
        const anchor = triggerRef.current;
        if (!anchor) return;
        const rect = anchor.getBoundingClientRect();
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        const width = Math.min(360, Math.max(250, viewportWidth - 24));
        const above = rect.top - 16;
        const below = viewportHeight - rect.bottom - 16;
        const placeBelow = above < 250 && below > above;
        const right = Math.max(12, Math.min(viewportWidth - rect.right, viewportWidth - width - 12));
        if (placeBelow) {
          setPosition({
            top: rect.bottom + 8, bottom: 'auto', right, width,
            maxHeight: Math.max(180, Math.min(560, below)),
          });
        } else {
          setPosition({
            top: 'auto', bottom: viewportHeight - rect.top + 8, right, width,
            maxHeight: Math.max(180, Math.min(560, above)),
          });
        }
      };
      update();
      window.addEventListener('resize', update);
      window.addEventListener('scroll', update, true);
      return () => {
        window.removeEventListener('resize', update);
        window.removeEventListener('scroll', update, true);
      };
    }, [open]);

    if (!runtime || !sessionId || !state) return null;

    const lang = runtime.lang();
    const armed = state.armed;
    const dueLabel = armed ? formatDue(armed.dueAt, lang) : '';
    const selectedLabel = armed
      ? (armed.dueAt <= Date.now() ? runtime.t('expiredShort') : dueLabel)
      : '';
    const draftText = input && typeof input.draft === 'string' ? input.draft : '';
    const jobs = Array.isArray(state.jobs) ? state.jobs : [];
    const pendingJobs = jobs.filter(job => job.status !== 'failed');

    const seedDraft = () => {
      const current = runtime.get(sessionId);
      const target = current.armed && current.armed.dueAt > Date.now() + 500
        ? current.armed.dueAt
        : defaultDue();
      setDraftValue(toLocalInputValue(target));
      setLocalError(null);
    };

    const openPanel = () => {
      if (state.pending) return;
      if (open) {
        setOpen(false);
        return;
      }
      seedDraft();
      setOpen(true);
    };

    const chooseQuick = (choice) => {
      if (state.pending) return;
      const due = quickDueMs(choice, Date.now());
      if (!Number.isFinite(due)) {
        setLocalError(runtime.t('errNotFuture'));
        return;
      }
      if (runtime.arm(sessionId, due)) {
        setLocalError(null);
        setOpen(false);
      }
    };

    const chooseCustom = () => {
      if (state.pending) return;
      const due = fromLocalInputValue(draftValue);
      if (!Number.isFinite(due)) {
        setLocalError(runtime.t('errInvalidTime'));
        return;
      }
      if (due <= Date.now() + 500) {
        setLocalError(runtime.t('errNotFuture'));
        return;
      }
      if (runtime.arm(sessionId, due)) {
        setLocalError(null);
        setOpen(false);
      }
    };

    const disarm = () => {
      if (runtime.disarm(sessionId)) {
        setLocalError(null);
        setOpen(false);
      }
    };

    let trigger;
    if (armed) {
      trigger = React.createElement('button', {
        ref: triggerRef, type: 'button', className: 'sds-pill',
        title: runtime.t('armedTitle', { time: dueLabel }),
        'aria-label': runtime.t('armedTitle', { time: dueLabel }),
        'aria-haspopup': 'dialog', 'aria-expanded': open,
        disabled: state.pending, onClick: openPanel,
      },
        clockIcon(13),
        React.createElement('span', null, state.pending ? runtime.t('scheduling') : selectedLabel),
      );
    } else {
      const nextPending = pendingJobs[0];
      const failedOnly = pendingJobs.length === 0 && jobs.length > 0;
      const nextTime = nextPending ? formatDue(nextPending.dueAt, lang) : '';
      let label = runtime.t('trigger');
      let title = runtime.t('triggerTitle');
      let triggerClass = 'sds-btn';
      if (failedOnly) {
        label = runtime.t('triggerPendingFailed', { n: jobs.length });
        title = runtime.t('triggerPendingTitle', { time: formatDue(jobs[0].dueAt, lang) });
        triggerClass = 'sds-btn sds-btn-attention';
      } else if (jobs.length > 0) {
        label = jobs.length === 1
          ? runtime.t('triggerPending', { time: nextTime })
          : runtime.t('triggerPendingMulti', { n: pendingJobs.length });
        title = runtime.t('triggerPendingTitle', { time: nextTime });
        triggerClass = 'sds-btn sds-btn-pending';
      }
      trigger = React.createElement('button', {
        ref: triggerRef, type: 'button', className: triggerClass,
        title, 'aria-label': title,
        'aria-haspopup': 'dialog', 'aria-expanded': open,
        onClick: openPanel,
      },
        clockIcon(14),
        React.createElement('span', { className: 'sds-btn-label' }, label),
      );
    }

    let panel = null;
    if (open && position) {
      const quickButtons = QUICK_CHOICES.map(choice => {
        const due = quickDueMs(choice, Date.now());
        const past = !Number.isFinite(due);
        return React.createElement('button', {
          key: choice.id, type: 'button', className: 'sds-chip',
          disabled: state.pending || past,
          title: past ? runtime.t('errNotFuture') : undefined,
          onClick: () => chooseQuick(choice),
        }, runtime.t(choice.id));
      });

      const jobRows = jobs.map(job => {
        const jobTime = formatDue(job.dueAt, lang);
        const failed = job.status === 'failed';
        const canceling = state.canceling.includes(job.id);
        return React.createElement('div', {
          key: job.id, className: failed ? 'sds-job sds-job-failed' : 'sds-job',
        },
          React.createElement('div', { className: 'sds-job-main' },
            React.createElement('div', { className: 'sds-job-top' },
              React.createElement('span', { className: 'sds-job-time' }, jobTime),
              React.createElement('span', { className: 'sds-job-state' }, runtime.t(failed ? 'jobFailed' : 'jobWaiting')),
            ),
            React.createElement('div', {
              className: 'sds-job-text',
              title: failed ? runtime.t('jobFailedTitle', { reason: job.lastError || '' }) + ' · ' + job.text : job.text,
            }, truncate(job.text, 96)),
          ),
          React.createElement('button', {
            type: 'button', className: 'sds-icon',
            title: runtime.t('cancelJob'),
            'aria-label': runtime.t('cancelJobAria', { time: jobTime }),
            disabled: canceling,
            onClick: () => { void runtime.cancelJob(sessionId, job.id); },
          }, canceling ? '…' : closeIcon(13)),
        );
      });

      const panelChildren = [
        React.createElement('div', { key: 'head', className: 'sds-head' },
          React.createElement('span', { className: 'sds-title' }, runtime.t('panelTitle')),
          React.createElement('button', {
            type: 'button', className: 'sds-icon', title: runtime.t('close'), 'aria-label': runtime.t('close'),
            onClick: () => setOpen(false),
          }, closeIcon(14)),
        ),
        React.createElement('p', { key: 'hint', className: 'sds-hint' }, runtime.t('panelHint')),
        React.createElement('div', { key: 'quick', className: 'sds-quick' }, quickButtons),
        React.createElement('label', { key: 'field', className: 'sds-field' },
          React.createElement('span', { className: 'sds-label' }, runtime.t('customLabel')),
          React.createElement('input', {
            type: 'datetime-local', className: 'sds-input', step: 60,
            min: toLocalInputValue(roundUpMinute(Date.now() + 60000)),
            value: draftValue, disabled: state.pending,
            onChange: (event) => { setDraftValue(event.target.value); setLocalError(null); },
          }),
        ),
        React.createElement('div', { key: 'tz', className: 'sds-meta' }, runtime.t('timezone', { zone: localTimeZone() })),
      ];
      const shownError = localError || (state.notice && state.notice.kind === 'error' ? state.notice.text : null);
      if (shownError) {
        panelChildren.push(React.createElement('div', {
          key: 'error', className: 'sds-error', role: 'alert',
        }, shownError));
      }
      panelChildren.push(React.createElement('div', { key: 'actions', className: 'sds-actions' },
        armed ? React.createElement('button', {
          type: 'button', className: 'sds-link', disabled: state.pending, onClick: disarm,
        }, runtime.t('disarm')) : null,
        React.createElement('button', {
          type: 'button', className: 'sds-primary', disabled: state.pending, onClick: chooseCustom,
        }, runtime.t(armed ? 'update' : 'confirm')),
      ));
      if (jobs.length > 0) {
        panelChildren.push(React.createElement('div', { key: 'jobs', className: 'sds-jobs' },
          React.createElement('div', { className: 'sds-jobs-title' }, runtime.t('panelJobsTitle')),
          jobRows,
        ));
      }
      panel = React.createElement('div', {
        ref: panelRef, className: 'sds-panel', role: 'dialog', 'aria-label': runtime.t('panelTitle'),
        tabIndex: -1, style: position,
      }, panelChildren);
    }

    const children = [
      React.createElement('span', {
        key: 'control', ref: rootRef, className: armed ? 'sds-root sds-armed' : 'sds-root',
      },
        trigger,
        armed ? React.createElement('button', {
          type: 'button', className: 'sds-clear',
          title: runtime.t('disarm'), 'aria-label': runtime.t('disarm'),
          disabled: state.pending, onClick: disarm,
        }, closeIcon(13)) : null,
      ),
    ];
    if (panel && Portal) children.push(React.createElement(Portal, { key: 'portal' }, panel));
    return React.createElement(React.Fragment, null, children);
  }

  function Dock(props) {
    const sessionId = props && props.sessionId;
    const useInput = props && props.useInput;
    const input = useInput(snapshot => snapshot);
    const state = useRuntimeState(activeRuntime, sessionId);
    if (!activeRuntime || !sessionId || !state) return null;
    const runtime = activeRuntime;
    const armed = state.armed;
    const jobs = Array.isArray(state.jobs) ? state.jobs : [];
    const notice = state.notice;
    if (!armed && jobs.length === 0 && !notice) return null;

    const lang = runtime.lang();
    const draftText = input && typeof input.draft === 'string' ? input.draft : '';
    const attachmentCount = input && Array.isArray(input.attachmentIds) ? input.attachmentIds.length : 0;
    const draftPreview = draftText.trim() !== ''
      ? truncate(draftText, 52)
      : attachmentCount > 0 ? runtime.t('errOnlyPlain') : runtime.t('noDraft');

    const children = [];
    if (armed) {
      const time = formatDue(armed.dueAt, lang);
      const hint = draftText.trim() !== ''
        ? runtime.t('dockArmedHint', { text: draftPreview })
        : runtime.t('dockArmedEmpty');
      children.push(React.createElement('span', { key: 'armed', className: 'sds-dock-item sds-dock-armed' },
        React.createElement('button', {
          type: 'button', className: 'sds-dock-link',
          title: runtime.t('armedTitle', { time }),
          onClick: () => runtime.requestPanel(sessionId),
        },
          React.createElement('span', { className: 'sds-dock-clock' }, clockIcon(13)),
          React.createElement('span', { className: 'sds-dock-strong' }, runtime.t('dockArmed')),
          React.createElement('span', { className: 'sds-dock-sep', 'aria-hidden': true }, '·'),
          React.createElement('span', { className: 'sds-dock-strong', style: { fontVariantNumeric: 'tabular-nums' } }, time),
          React.createElement('span', { className: 'sds-dock-sep', 'aria-hidden': true }, '·'),
          React.createElement('span', { className: 'sds-dock-text' }, hint),
        ),
      ));
    } else if (jobs.length > 0) {
      const failedCount = jobs.filter(job => job.status === 'failed').length;
      const nextPending = jobs.find(job => job.status !== 'failed');
      let summary;
      if (jobs.length === 1) {
        const only = jobs[0];
        summary = only.status === 'failed'
          ? `${runtime.t('failedSummary', { n: 1 })} · ${formatDue(only.dueAt, lang)}`
          : `${runtime.t('dockPending')} · ${formatDue(only.dueAt, lang)} · ${truncate(only.text, 42)}`;
      } else if (failedCount > 0 && failedCount < jobs.length) {
        summary = `${runtime.t('mixedSummary', { n: jobs.length, failed: failedCount })} · ${runtime.t('dockNext', { time: formatDue(nextPending.dueAt, lang) })}`;
      } else if (failedCount === jobs.length) {
        summary = runtime.t('failedSummary', { n: failedCount });
      } else {
        summary = `${runtime.t('pendingCount', { n: jobs.length })} · ${runtime.t('dockNext', { time: formatDue(nextPending.dueAt, lang) })}`;
      }
      const single = jobs.length === 1 ? jobs[0] : null;
      const singleCanceling = single ? state.canceling.includes(single.id) : false;
      children.push(React.createElement('span', {
        key: 'jobs', className: single && single.status === 'failed' ? 'sds-dock-item sds-dock-failed' : 'sds-dock-item',
      },
        React.createElement('button', {
          type: 'button', className: 'sds-dock-link',
          title: summary, onClick: () => runtime.requestPanel(sessionId),
        },
          React.createElement('span', { className: 'sds-dock-clock' }, clockIcon(13)),
          React.createElement('span', { className: 'sds-dock-text', style: single ? {} : { maxWidth: '42vw' } }, summary),
        ),
        single ? React.createElement('button', {
          type: 'button', className: 'sds-dock-x', title: runtime.t('cancelJob'),
          'aria-label': runtime.t('cancelJobAria', { time: formatDue(single.dueAt, lang) }),
          disabled: singleCanceling, onClick: () => { void runtime.cancelJob(sessionId, single.id); },
        }, closeIcon(12)) : null,
      ));
    }

    if (notice && notice.kind === 'error') {
      children.push(React.createElement('span', { key: 'notice', className: 'sds-dock-notice', role: 'alert' },
        React.createElement('span', { className: 'sds-dock-notice-text' }, notice.text),
        React.createElement('button', {
          type: 'button', className: 'sds-dock-notice-x', title: runtime.t('dismiss'), 'aria-label': runtime.t('dismiss'),
          onClick: () => runtime.dismissNotice(sessionId),
        }, closeIcon(11)),
      ));
    }

    return React.createElement('div', { className: 'sds-dock', role: 'status', 'aria-live': 'polite' }, children);
  }

  window.__ModuleLoader__.load({
    id: ID,
    factory(require) {
      React = require('react');

      function apply(ctx) {
        ctx.effect(() => {
          const disposeZh = ctx.locale.register(NS, 'zh', zh);
          const disposeEn = ctx.locale.register(NS, 'en', en);
          return () => {
            disposeZh();
            disposeEn();
          };
        }, 'dsh-schedule: locale dictionaries');

        ctx.effect(() => {
          if (typeof document === 'undefined' || !document.head) return undefined;
          const style = document.createElement('style');
          style.setAttribute('data-dsh-schedule', '');
          style.textContent = CSS;
          document.head.appendChild(style);
          return () => style.remove();
        }, 'dsh-schedule: styles');

        activeRuntime = createRuntime(ctx);
        ctx.effect(() => () => {
          if (activeRuntime) activeRuntime.dispose();
          activeRuntime = null;
        }, 'dsh-schedule: runtime');

        ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
          name: 'conversation.input.right',
          id: 'dsh-schedule-toolbar',
          order: 6,
        }, Toolbar));

        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'dsh-schedule-dock',
          order: 5,
        }, Dock));
      }

      return {
        name: ID,
        inject: ['slots', 'locale', 'sessions', 'conversation'],
        apply,
        __runtime: () => activeRuntime,
        __test: { QUICK_CHOICES, quickDueMs, nextQuickDue, dicts: { zh, en } },
      };
    },
  });
})();
