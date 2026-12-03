/**
 * Option 1: Serverless multi-device persistence via Google Drive appDataFolder.
 * Uses the user's direct Google OAuth 2.0 access token (scope drive.appdata)
 * without any custom backend server.
 */

import {
  mergeSyncPayloads,
  parseSyncPayload,
  serializeSyncPayload,
} from './crdt-merge.js';

export const DRIVE_APPDATA_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
export const DRIVE_SYNC_FILENAME = 'timetracker-sync.json';

export const DRIVE_ENDPOINTS = Object.freeze({
  files: 'https://www.googleapis.com/drive/v3/files',
  upload: 'https://www.googleapis.com/upload/drive/v3/files',
});

export class DriveConflictError extends Error {
  constructor(message = 'Conflit de version détecté sur Google Drive.', status = 412) {
    super(message);
    this.name = 'DriveConflictError';
    this.code = 'DRIVE_CONFLICT';
    this.status = status;
  }
}

export function buildDriveMultipartBody({ metadata, contentJson, boundary }) {
  return [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    contentJson,
    `--${boundary}--`,
    '',
  ].join('\r\n');
}

export async function findDriveSyncFile({ accessToken, fetchImpl = globalThis.fetch, fileName = DRIVE_SYNC_FILENAME }) {
  const query = encodeURIComponent(`name='${fileName}' and trashed=false`);
  const url = `${DRIVE_ENDPOINTS.files}?spaces=appDataFolder&q=${query}&fields=files(id,name,modifiedTime,version,headRevisionId,md5Checksum)&pageSize=1`;
  const res = await fetchImpl(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    throw new Error(`Impossible de consulter Google Drive appDataFolder (HTTP ${res.status}).`);
  }

  const data = await res.json();
  const files = Array.isArray(data?.files) ? data.files : [];
  return files[0] || null;
}

export async function downloadDriveSyncFileWithMeta({ fileId, accessToken, fetchImpl = globalThis.fetch }) {
  const url = `${DRIVE_ENDPOINTS.files}/${encodeURIComponent(fileId)}?alt=media`;
  const res = await fetchImpl(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    throw new Error(`Impossible de télécharger la sauvegarde Drive (HTTP ${res.status}).`);
  }

  const text = await res.text();
  const etag = typeof res.headers?.get === 'function' ? (res.headers.get('etag') || res.headers.get('ETag') || null) : null;
  return {
    payload: parseSyncPayload(text),
    etag,
  };
}

export async function downloadDriveSyncFile({ fileId, accessToken, fetchImpl = globalThis.fetch }) {
  const { payload } = await downloadDriveSyncFileWithMeta({ fileId, accessToken, fetchImpl });
  return payload;
}

export async function uploadDriveSyncFile({
  payload,
  accessToken,
  existingFileId = null,
  expectedEtag = null,
  fetchImpl = globalThis.fetch,
  fileName = DRIVE_SYNC_FILENAME,
}) {
  const boundary = `tt_sync_${Date.now().toString(36)}`;
  const metadata = existingFileId
    ? { name: fileName, mimeType: 'application/json' }
    : { name: fileName, parents: ['appDataFolder'], mimeType: 'application/json' };

  const body = buildDriveMultipartBody({
    metadata,
    contentJson: JSON.stringify(payload),
    boundary,
  });

  const url = existingFileId
    ? `${DRIVE_ENDPOINTS.upload}/${encodeURIComponent(existingFileId)}?uploadType=multipart&fields=id,modifiedTime,version,headRevisionId,md5Checksum`
    : `${DRIVE_ENDPOINTS.upload}?uploadType=multipart&fields=id,modifiedTime,version,headRevisionId,md5Checksum`;

  const headers = {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': `multipart/related; boundary=${boundary}`,
  };
  if (existingFileId && expectedEtag) {
    headers['If-Match'] = expectedEtag;
  }

  const res = await fetchImpl(url, {
    method: existingFileId ? 'PATCH' : 'POST',
    headers,
    body,
  });

  if (res.status === 409 || res.status === 412) {
    throw new DriveConflictError(
      `Conflit d’écriture concurrente détecté sur Google Drive (HTTP ${res.status}).`,
      res.status
    );
  }

  if (!res.ok) {
    throw new Error(`Impossible d’enregistrer la sauvegarde sur Google Drive (HTTP ${res.status}).`);
  }

  const nextMeta = await res.json();
  const nextEtag = typeof res.headers?.get === 'function' ? (res.headers.get('etag') || res.headers.get('ETag') || null) : null;
  return nextEtag && nextMeta && typeof nextMeta === 'object'
    ? { ...nextMeta, etag: nextEtag }
    : nextMeta;
}

/**
 * Synchronizes local state with Google Drive appDataFolder.
 * Note on concurrency: uses HTTP conditional `If-Match` when the Drive response provides
 * an `ETag` (retrying on HTTP 409/412 by re-downloading and CRDT-merging). When Drive API
 * responses omit ETag headers, concurrent writes cannot be strictly serialized by Drive and
 * fall back to last-writer CRDT merge.
 */
export async function syncWithGoogleDrive({
  authClient,
  getLocalPayload,
  applyMergedPayload,
  fetchImpl = typeof fetch !== 'undefined' ? fetch.bind(globalThis) : null,
  fileName = DRIVE_SYNC_FILENAME,
  maxConflictRetries = 2,
} = {}) {
  if (!authClient) {
    throw new Error('Client d’authentification Google indisponible.');
  }
  if (typeof fetchImpl !== 'function') {
    throw new Error('API fetch indisponible pour synchroniser avec Google Drive.');
  }

  const accessToken = await authClient.ensureAccessToken({
    scope: DRIVE_APPDATA_SCOPE,
    prompt: '',
  });

  const maxAttempts = Math.max(1, Number(maxConflictRetries) + 1);
  let remoteFile = await findDriveSyncFile({ accessToken, fetchImpl, fileName });
  let hadRemote = false;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const localRaw = getLocalPayload();
    let merged;
    let expectedEtag = remoteFile?.etag || null;

    if (remoteFile?.id) {
      const downloaded = await downloadDriveSyncFileWithMeta({
        fileId: remoteFile.id,
        accessToken,
        fetchImpl,
      });
      if (downloaded.etag) {
        expectedEtag = downloaded.etag;
      }
      merged = mergeSyncPayloads(localRaw, downloaded.payload);
      hadRemote = true;
      await applyMergedPayload(merged);
    } else {
      merged = mergeSyncPayloads(localRaw, {
        entries: [],
        activities: [],
        categories: [],
        templates: [],
        tombstones: {},
      });
    }

    const serialized = serializeSyncPayload({
      entries: merged.entries,
      activities: merged.activities,
      categories: merged.categories,
      templates: merged.templates,
      tombstones: merged.tombstones,
      deviceId: localRaw.deviceId || 'local',
    });

    try {
      const uploaded = await uploadDriveSyncFile({
        payload: serialized,
        accessToken,
        existingFileId: remoteFile?.id || null,
        expectedEtag,
        fetchImpl,
        fileName,
      });

      return {
        syncedAt: new Date().toISOString(),
        fileId: uploaded?.id || remoteFile?.id || null,
        etag: uploaded?.etag || expectedEtag || null,
        version: uploaded?.version ?? remoteFile?.version ?? null,
        hadRemote,
        conflictRetries: attempt,
        counts: {
          entries: merged.entries.length,
          activities: merged.activities.length,
          categories: merged.categories.length,
          templates: merged.templates.length,
        },
      };
    } catch (err) {
      const isConflict = err?.code === 'DRIVE_CONFLICT' || err?.status === 409 || err?.status === 412;
      if (!isConflict || attempt >= maxAttempts - 1) {
        throw err;
      }
      remoteFile = await findDriveSyncFile({ accessToken, fetchImpl, fileName });
    }
  }

  throw new DriveConflictError('Conflit persistant lors de la synchronisation Google Drive.');
}
