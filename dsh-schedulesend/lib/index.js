/**
 * dsh-schedulesend · Host half
 *
 * Stores delayed text messages and admits each one through the ordinary Session
 * prompt path when its due time arrives. Nothing is sent to the Session (or the
 * model) before that moment. The queue lives outside the repository in
 * `data-schedulesend/queue.json` (or Config.dataDir when set).
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const name = 'dsh-schedulesend';
export const inject = ['webServer'];

const API = '/api/dsh-schedulesend';
const QUEUE_VERSION = 1;
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const MAX_ATTEMPTS = 3;
const RETRY_BACKOFF_MS = 5_000;
const PROMPT_TIMEOUT_MS = 20_000;
const MAX_TIMER_DELAY_MS = 2_147_000_000;
const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DATA_DIR = path.resolve(HERE, '..', '..', '..', 'data-schedulesend');

function log(ctx, level, message) {
  try {
    const logger = ctx && ctx.logger;
    if (logger && typeof logger[level] === 'function') {
      logger[level](`[dsh-schedulesend] ${message}`);
      return;
    }
    if (typeof logger === 'function') {
      logger(`[dsh-schedulesend] ${message}`);
      return;
    }
  } catch { /* logging must never break delivery */ }
  if (level === 'error') console.error(`[dsh-schedulesend] ${message}`);
}

function resolveDataFile(config) {
  const configured = config && typeof config.dataDir === 'string' && config.dataDir.trim() !== ''
    ? config.dataDir.trim()
    : undefined;
  const dir = configured ? path.resolve(configured) : DEFAULT_DATA_DIR;
  return { dir, file: path.join(dir, 'queue.json') };
}

function responseJson(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(text),
    'Cache-Control': 'no-store',
  });
  res.end(text);
}

function safeError(error) {
  const raw = error instanceof Error ? error.message : String(error);
  return raw.replace(/\s+/g, ' ').trim().slice(0, 600);
}

function errorCodeOf(error) {
  return error && typeof error === 'object' && typeof error.code === 'string'
    ? error.code
    : undefined;
}

function isPermanentDeliveryError(error) {
  const code = errorCodeOf(error);
  return code === 'session/not-found' || code === 'session/forbidden' || code === 'gateway/bad-request';
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > MAX_BODY_BYTES) {
      const error = new Error('request body is too large');
      error.code = 'too_large';
      throw error;
    }
    chunks.push(buffer);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  if (text.trim() === '') return {};
  try {
    return JSON.parse(text);
  } catch {
    const error = new Error('request body is not valid JSON');
    error.code = 'invalid_json';
    throw error;
  }
}

/** Same-origin and JSON-only gate for the local HTTP surface. */
function guard(req) {
  const headers = req.headers || {};
  if (String(headers['sec-fetch-site'] || '').toLowerCase() === 'cross-site') return 'cross-site';
  if (headers.origin && headers.origin !== 'null') {
    try {
      const origin = new URL(headers.origin);
      if (/^https?:$/.test(origin.protocol) && headers.host
        && origin.host.toLowerCase() !== String(headers.host).toLowerCase()) return 'cross-origin';
    } catch {
      return 'invalid-origin';
    }
  }
  if (req.method && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    if (!/^application\/json\s*(?:;|$)/i.test(String(headers['content-type'] || ''))) return 'content-type';
  }
  return null;
}

function isoOf(ms) {
  return new Date(ms).toISOString();
}

function publicJob(job) {
  return {
    id: job.id,
    sessionId: job.sessionId,
    text: job.text,
    dueAt: job.dueAt,
    dueAtIso: isoOf(job.dueAt),
    createdAt: job.createdAt,
    status: job.status,
    attempts: job.attempts ?? 0,
    ...(job.lastError ? { lastError: job.lastError } : {}),
    ...(job.nextAttemptAt ? { nextAttemptAt: job.nextAttemptAt } : {}),
  };
}

function decodeStoredJobs(raw) {
  if (!raw || typeof raw !== 'object' || raw.version !== QUEUE_VERSION || !Array.isArray(raw.jobs)) {
    throw new Error('unsupported queue file format');
  }
  const jobs = new Map();
  for (const item of raw.jobs) {
    if (!item || typeof item !== 'object') continue;
    if (typeof item.id !== 'string' || item.id === '') continue;
    if (typeof item.sessionId !== 'string' || item.sessionId === '') continue;
    if (typeof item.text !== 'string' || item.text.trim() === '') continue;
    if (!Number.isFinite(item.dueAt)) continue;
    const status = item.status === 'failed' ? 'failed' : 'pending';
    const job = {
      id: item.id,
      sessionId: item.sessionId,
      text: item.text,
      dueAt: item.dueAt,
      createdAt: Number.isFinite(item.createdAt) ? item.createdAt : Date.now(),
      status,
      attempts: Number.isSafeInteger(item.attempts) && item.attempts >= 0 ? item.attempts : 0,
    };
    if (typeof item.timeZone === 'string' && item.timeZone !== '') job.timeZone = item.timeZone;
    if (typeof item.lastError === 'string' && item.lastError !== '') job.lastError = item.lastError;
    if (status === 'pending' && Number.isFinite(item.nextAttemptAt)) job.nextAttemptAt = item.nextAttemptAt;
    if (status === 'failed' && Number.isFinite(item.failedAt)) job.failedAt = item.failedAt;
    jobs.set(job.id, job);
  }
  return jobs;
}

/** Serialized persistent queue, timer, and Session-prompt delivery. */
export class MessageDeliveryQueue {
  constructor(ctx, file, logger) {
    this.ctx = ctx;
    this.file = file;
    this.log = logger;
    this.jobs = new Map();
    this.chain = Promise.resolve();
    this.timer = undefined;
    this.activeController = undefined;
    this.disposed = false;
    this.ready = undefined;
  }

  start() {
    if (this.ready) return this.ready;
    this.ready = this.load().then(() => {
      if (!this.disposed) this.schedule();
    });
    return this.ready;
  }

  async load() {
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    let text;
    try {
      text = await fs.readFile(this.file, 'utf8');
    } catch (error) {
      if (error && error.code === 'ENOENT') return;
      throw error;
    }
    try {
      this.jobs = decodeStoredJobs(JSON.parse(text));
    } catch (error) {
      // Keep the unreadable original for inspection; a fresh queue lets the
      // input control keep working instead of breaking the whole plugin.
      const backup = `${this.file}.corrupt-${Date.now()}`;
      await fs.rename(this.file, backup).catch(() => {});
      this.log('error', `could not read ${this.file} (${safeError(error)}); moved it to ${backup}`);
      this.jobs = new Map();
    }
  }

  enqueue(operation) {
    const run = this.chain.then(operation, operation);
    this.chain = run.then(() => undefined, () => undefined);
    return run;
  }

  async save() {
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    const payload = JSON.stringify({
      version: QUEUE_VERSION,
      savedAt: isoOf(Date.now()),
      jobs: [...this.jobs.values()].sort((a, b) => a.dueAt - b.dueAt),
    }, null, 2);
    const temporary = `${this.file}.tmp-${process.pid}-${crypto.randomBytes(4).toString('hex')}`;
    await fs.writeFile(temporary, payload, 'utf8');
    try {
      await fs.rename(temporary, this.file);
    } catch (error) {
      await fs.unlink(temporary).catch(() => {});
      throw error;
    }
  }

  schedule() {
    if (this.disposed) return;
    if (this.timer !== undefined) {
      clearTimeout(this.timer);
      this.timer = undefined;
    }
    let nextAt = Infinity;
    for (const job of this.jobs.values()) {
      if (job.status !== 'pending') continue;
      const at = Math.max(job.dueAt, job.nextAttemptAt ?? 0);
      if (at < nextAt) nextAt = at;
    }
    if (!Number.isFinite(nextAt)) return;
    const delay = Math.max(0, Math.min(nextAt - Date.now(), MAX_TIMER_DELAY_MS));
    this.timer = setTimeout(() => {
      this.timer = undefined;
      void this.enqueue(() => this.processDue())
        .catch((error) => this.log('error', `delivery pass failed: ${safeError(error)}`))
        .finally(() => { this.schedule(); });
    }, delay);
    if (typeof this.timer.unref === 'function') this.timer.unref();
  }

  async processDue() {
    if (this.disposed) return;
    const now = Date.now();
    const due = [...this.jobs.values()]
      .filter(job => job.status === 'pending' && Math.max(job.dueAt, job.nextAttemptAt ?? 0) <= now)
      .sort((a, b) => Math.max(a.dueAt, a.nextAttemptAt ?? 0) - Math.max(b.dueAt, b.nextAttemptAt ?? 0));
    for (const job of due) {
      if (this.disposed) return;
      if (this.jobs.get(job.id) !== job || job.status !== 'pending') continue;
      await this.deliver(job);
    }
  }

  async deliver(job) {
    const controller = this.ctx.get('sessionController') ?? this.ctx.sessionController;
    if (!controller || typeof controller.prompt !== 'function') {
      await this.recordFailure(job, new Error('Session prompt service is unavailable'));
      return;
    }
    const abort = new AbortController();
    this.activeController = abort;
    const timeout = setTimeout(() => abort.abort(), PROMPT_TIMEOUT_MS);
    if (typeof timeout.unref === 'function') timeout.unref();
    try {
      await controller.prompt({
        requestId: `schedulesend-${job.id}`,
        sessionId: job.sessionId,
        mode: 'queue',
        content: [{ type: 'text', text: job.text }],
        ...(job.timeZone ? { clientTimeZone: job.timeZone } : {}),
      }, abort.signal);
      // Only the same still-present job may be removed; disposal leaves the
      // durable row for the next runtime, whose identical requestId dedupes.
      if (this.disposed) return;
      if (this.jobs.get(job.id) === job) {
        this.jobs.delete(job.id);
        await this.save().catch((error) => this.log('error', `could not persist delivery of ${job.id}: ${safeError(error)}`));
      }
    } catch (error) {
      if (this.disposed) return;
      await this.recordFailure(job, error);
    } finally {
      clearTimeout(timeout);
      if (this.activeController === abort) this.activeController = undefined;
    }
  }

  async recordFailure(job, error) {
    if (this.jobs.get(job.id) !== job) return;
    const now = Date.now();
    job.attempts = (job.attempts ?? 0) + 1;
    job.lastError = safeError(error);
    if (isPermanentDeliveryError(error) || job.attempts >= MAX_ATTEMPTS) {
      job.status = 'failed';
      job.failedAt = now;
      delete job.nextAttemptAt;
    } else {
      // Keep the one-shot job pending and retry with the same requestId.
      job.nextAttemptAt = now + RETRY_BACKOFF_MS * job.attempts;
    }
    await this.save().catch((saveError) => this.log('error', `could not persist failed delivery of ${job.id}: ${safeError(saveError)}`));
  }

  async add(job) {
    if (this.jobs.has(job.id)) throw Object.assign(new Error('duplicate job id'), { code: 'duplicate' });
    this.jobs.set(job.id, job);
    try {
      await this.save();
    } catch (error) {
      this.jobs.delete(job.id);
      throw error;
    }
    this.schedule();
    return job;
  }

  async cancel(id, sessionId) {
    const job = this.jobs.get(id);
    if (!job) return undefined;
    if (sessionId !== undefined && job.sessionId !== sessionId) {
      throw Object.assign(new Error('job belongs to another session'), { code: 'forbidden' });
    }
    this.jobs.delete(id);
    try {
      await this.save();
    } catch (error) {
      this.jobs.set(id, job);
      throw error;
    }
    this.schedule();
    return job;
  }

  list(sessionId) {
    return [...this.jobs.values()]
      .filter(job => sessionId === undefined || job.sessionId === sessionId)
      .sort((a, b) => a.dueAt - b.dueAt)
      .map(publicJob);
  }

  async dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.timer !== undefined) {
      clearTimeout(this.timer);
      this.timer = undefined;
    }
    this.activeController?.abort();
    await this.chain.catch(() => undefined);
  }
}

function validSessionId(value) {
  return typeof value === 'string' && value.trim() !== '' && value.length <= 512
    && !/[\u0000-\u001f]/.test(value);
}

function validateCreate(body) {
  const source = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  if (!validSessionId(source.sessionId)) {
    return { ok: false, code: 'invalid_session', message: 'sessionId must be a non-empty string.' };
  }
  if (typeof source.text !== 'string' || source.text.trim() === '') {
    return { ok: false, code: 'empty_message', message: 'text must contain non-whitespace characters.' };
  }
  const text = source.text.trim();
  if (text.length > 1_000_000) {
    return { ok: false, code: 'too_long', message: 'message text is too long.' };
  }
  if (typeof source.dueAt !== 'string' && typeof source.dueAt !== 'number') {
    return { ok: false, code: 'invalid_time', message: 'dueAt must be an ISO timestamp.' };
  }
  const dueAt = Date.parse(source.dueAt);
  if (!Number.isFinite(dueAt)) {
    return { ok: false, code: 'invalid_time', message: 'dueAt is not a valid timestamp.' };
  }
  if (dueAt <= Date.now() + 500) {
    return { ok: false, code: 'not_future', message: 'dueAt must be in the future.' };
  }
  if (dueAt > 253_402_300_799_000) {
    return { ok: false, code: 'invalid_time', message: 'dueAt is out of range.' };
  }
  let timeZone;
  if (source.timeZone !== undefined && source.timeZone !== null && source.timeZone !== '') {
    if (typeof source.timeZone !== 'string' || source.timeZone.length > 100) {
      return { ok: false, code: 'invalid_time_zone', message: 'timeZone must be an IANA time zone name.' };
    }
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: source.timeZone }).format(0);
      timeZone = source.timeZone;
    } catch {
      return { ok: false, code: 'invalid_time_zone', message: 'timeZone must be an IANA time zone name.' };
    }
  }
  return { ok: true, value: { sessionId: source.sessionId, text, dueAt, timeZone } };
}

function routesFor(queue) {
  const route = (method, pathname, handler) => ({
    kind: 'exact',
    path: `${API}${pathname}`,
    handler: async (req, res) => {
      if (req.method !== method && !(method === 'GET' && req.method === 'HEAD')) {
        res.setHeader?.('Allow', method === 'GET' ? 'GET, HEAD' : method);
        return responseJson(res, 405, { ok: false, code: 'method_not_allowed', error: 'Method not allowed.' });
      }
      const blocked = guard(req);
      if (blocked) return responseJson(res, 403, { ok: false, code: 'request_rejected', error: `Request rejected (${blocked}).` });
      try {
        await queue.start();
        return await handler(req, res);
      } catch (error) {
        const code = errorCodeOf(error);
        if (code === 'too_large') return responseJson(res, 413, { ok: false, code, error: 'Request body is too large.' });
        if (code === 'invalid_json') return responseJson(res, 400, { ok: false, code, error: 'Request body is not valid JSON.' });
        if (code === 'forbidden') return responseJson(res, 403, { ok: false, code, error: 'That scheduled message belongs to another conversation.' });
        log(queue.ctx, 'error', `${method} ${pathname}: ${safeError(error)}`);
        return responseJson(res, 500, { ok: false, code: 'internal_error', error: 'The message could not be stored or updated.' });
      }
    },
  });

  return [
    route('GET', '/status', async (req, res) => {
      const url = new URL(req.url || '/', 'http://dsh.local');
      const sessionId = url.searchParams.get('sessionId') || undefined;
      if (sessionId !== undefined && !validSessionId(sessionId)) {
        return responseJson(res, 400, { ok: false, code: 'invalid_session', error: 'Invalid sessionId.' });
      }
      return responseJson(res, 200, { ok: true, now: Date.now(), jobs: queue.list(sessionId) });
    }),
    route('POST', '/create', async (req, res) => {
      const body = await readBody(req);
      const checked = validateCreate(body);
      if (!checked.ok) return responseJson(res, 400, { ok: false, code: checked.code, error: checked.message });
      const { sessionId, text, dueAt, timeZone } = checked.value;
      const now = Date.now();
      const job = await queue.enqueue(async () => {
        const created = {
          id: crypto.randomUUID(),
          sessionId,
          text,
          dueAt,
          createdAt: now,
          status: 'pending',
          attempts: 0,
          ...(timeZone ? { timeZone } : {}),
        };
        await queue.add(created);
        return created;
      });
      return responseJson(res, 200, { ok: true, now: Date.now(), job: publicJob(job) });
    }),
    route('POST', '/cancel', async (req, res) => {
      const body = await readBody(req);
      if (!body || typeof body !== 'object' || typeof body.id !== 'string' || body.id === '') {
        return responseJson(res, 400, { ok: false, code: 'invalid_id', error: 'id must be a non-empty string.' });
      }
      if (body.sessionId !== undefined && !validSessionId(body.sessionId)) {
        return responseJson(res, 400, { ok: false, code: 'invalid_session', error: 'Invalid sessionId.' });
      }
      const removed = await queue.enqueue(() => queue.cancel(body.id, body.sessionId));
      if (!removed) return responseJson(res, 404, { ok: false, code: 'not_found', error: 'That scheduled message no longer exists.' });
      return responseJson(res, 200, { ok: true, now: Date.now(), removed: publicJob(removed) });
    }),
  ];
}

/**
 * @param {object} ctx Host Cordis context. Uses webServer; resolves the optional
 *   sessionController at delivery time so temporary provider outages retry.
 * @param {{ dataDir?: string }} [config]
 */
export function apply(ctx, config = {}) {
  const { dir, file } = resolveDataFile(config);
  const queue = new MessageDeliveryQueue(ctx, file, (level, message) => log(ctx, level, message));
  queue.dataDir = dir;

  ctx.effect(() => {
    void queue.start().catch((error) => log(ctx, 'error', `queue start failed: ${safeError(error)}`));
    return () => queue.dispose();
  }, 'dsh-schedulesend: delivery queue');

  ctx.effect(() => {
    const disposers = routesFor(queue).map(route => ctx.webServer.register(route));
    return () => {
      for (const dispose of disposers.splice(0)) {
        try { dispose(); } catch { /* already disposed with the server */ }
      }
    };
  }, 'dsh-schedulesend: routes');
}

export const __test = {
  API,
  DEFAULT_DATA_DIR,
  decodeStoredJobs,
  publicJob,
  resolveDataFile,
  validateCreate,
  routesFor,
  MessageDeliveryQueue,
};
