/**
 * dsh-synchub · workspace storage compatibility
 *
 * DSH 0.4.0 moved the `workspace` storage domain to version 3:
 *
 *   v2 workspace record: { title, path, sessionIds, createdAt, updatedAt }
 *   v3 workspace record: { title, defaultEnvironmentId, sessionIds, createdAt, updatedAt }
 *   v3 environment record (tables.environments[id]):
 *     { resources: [{ kind: 'dir', path }], createdAt, updatedAt }
 *
 * `resources[0]` is the workspace's main directory. synchub reads and writes
 * workspace.json directly, so every path lookup and every created record must
 * understand both layouts; otherwise a 0.4+ install looks like every workspace
 * lost its directory.
 */
import crypto from 'node:crypto';

/** Version of the workspace storage domain in this document (0 when absent/old). */
export function workspaceStorageVersion(doc) {
  const version = doc && doc.unit && doc.unit.version;
  return Number.isFinite(version) ? version : 0;
}

/** True when the document uses (or is being prepared for) the v3 layout. */
export function isWorkspaceStorageV3(doc) {
  if (workspaceStorageVersion(doc) >= 3) return true;
  return Boolean(doc && doc.tables && doc.tables.environments && typeof doc.tables.environments === 'object');
}

/** Ensure the tables synchub writes into exist without changing the version. */
export function prepareWorkspaceStorage(doc) {
  if (!doc || typeof doc !== 'object') return doc;
  if (!doc.tables || typeof doc.tables !== 'object') doc.tables = {};
  if (!doc.tables.workspaces || typeof doc.tables.workspaces !== 'object') doc.tables.workspaces = {};
  if (isWorkspaceStorageV3(doc) && (!doc.tables.environments || typeof doc.tables.environments !== 'object')) {
    doc.tables.environments = {};
  }
  return doc;
}

/**
 * Resolve the workspace's main directory.
 * v2 kept it on the record as `path`; v3 keeps it in the environment named by
 * `defaultEnvironmentId` (first `{ kind: 'dir' }` resource).
 */
export function workspaceRecordPath(doc, record) {
  if (!record || typeof record !== 'object') return '';
  if (typeof record.path === 'string' && record.path) return record.path;
  const environments = doc && doc.tables && doc.tables.environments;
  const environmentId = record.defaultEnvironmentId;
  const environment = environmentId && environments && typeof environments === 'object'
    ? environments[environmentId]
    : null;
  const resources = environment && Array.isArray(environment.resources) ? environment.resources : [];
  for (const resource of resources) {
    if (resource && resource.kind === 'dir' && typeof resource.path === 'string' && resource.path) {
      return resource.path;
    }
  }
  return '';
}

/**
 * Add a workspace record in the layout the document already uses.
 * v3 gets a fresh environment row and points defaultEnvironmentId at it;
 * v2 keeps writing `path`. Returns the new workspace id.
 */
export function addWorkspaceRecord(doc, table, wsPath, title, now = new Date().toISOString()) {
  prepareWorkspaceStorage(doc);
  const wsId = crypto.randomUUID();
  if (isWorkspaceStorageV3(doc)) {
    const environmentId = crypto.randomUUID();
    doc.tables.environments[environmentId] = {
      resources: [{ kind: 'dir', path: wsPath }],
      createdAt: now,
      updatedAt: now,
    };
    table[wsId] = {
      title,
      defaultEnvironmentId: environmentId,
      sessionIds: [],
      createdAt: now,
      updatedAt: now,
    };
  } else {
    table[wsId] = {
      path: wsPath,
      title,
      sessionIds: [],
      createdAt: now,
      updatedAt: now,
    };
  }
  return wsId;
}