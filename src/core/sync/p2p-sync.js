/**
 * Option 2: Serverless direct Peer-to-Peer synchronization over WebRTC DataChannel
 * (plus same-device BroadcastChannel support) using CRDT LWW + Tombstone merges.
 */

import {
  mergeSyncPayloads,
  parseSyncPayload,
  serializeSyncPayload,
} from './crdt-merge.js';
import { hasSafeObjectStructure } from '../validation.js';

export const SIGNAL_PREFIX = 'TT1:';
export const DEFAULT_ICE_SERVERS = Object.freeze([
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
]);

const DEFAULT_CHUNK_SIZE = 14000;
export const MAX_SIGNAL_TOKEN_CHARS = 65536;
export const MAX_SYNC_PAYLOAD_BYTES = 10 * 1024 * 1024;
export const MAX_SYNC_CHUNKS = 2048;
export const MAX_CONCURRENT_TRANSFERS = 4;
export const TRANSFER_TTL_MS = 60_000;
const MAX_SINGLE_FRAME_CHARS = 256 * 1024;
const VALID_TRANSFER_ID_RE = /^[A-Za-z0-9._:-]{1,128}$/;

export function encodeSignalToken(sessionDescription) {
  if (!sessionDescription?.type || !sessionDescription?.sdp) {
    throw new Error('Description SDP WebRTC invalide.');
  }
  const payload = JSON.stringify({
    t: sessionDescription.type,
    s: sessionDescription.sdp,
  });
  const bytes = new TextEncoder().encode(payload);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64url = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${SIGNAL_PREFIX}${b64url}`;
}

export function decodeSignalToken(rawToken) {
  const trimmed = String(rawToken || '').trim();
  if (!trimmed.startsWith(SIGNAL_PREFIX)) {
    throw new Error('Code de connexion P2P invalide (préfixe TT1: attendu).');
  }
  if (trimmed.length > MAX_SIGNAL_TOKEN_CHARS) {
    throw new Error('Code de connexion P2P trop volumineux.');
  }
  const segment = trimmed.slice(SIGNAL_PREFIX.length);
  try {
    const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (normalized.length % 4)) % 4;
    const binary = atob(normalized + '='.repeat(padLen));
    const bytes = Uint8Array.from(binary, ch => ch.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!hasSafeObjectStructure(parsed, 8)) {
      throw new Error('Structure SDP invalide.');
    }
    if ((parsed?.t !== 'offer' && parsed?.t !== 'answer') || typeof parsed?.s !== 'string' || !parsed.s || parsed.s.length > 32768) {
      throw new Error('Champs SDP invalides.');
    }
    return { type: parsed.t, sdp: parsed.s };
  } catch {
    throw new Error('Impossible de décoder le code de connexion P2P.');
  }
}

export function chunkSyncPayload(payload, chunkSize = DEFAULT_CHUNK_SIZE, transferId = `tx_${Date.now().toString(36)}`) {
  const safeChunkSize = Math.max(256, Math.min(DEFAULT_CHUNK_SIZE * 4, Number(chunkSize) || DEFAULT_CHUNK_SIZE));
  const json = JSON.stringify(payload);
  if (json.length > MAX_SYNC_PAYLOAD_BYTES) {
    throw new Error('La charge de synchronisation P2P dépasse la limite maximale autorisée.');
  }
  const total = Math.max(1, Math.ceil(json.length / safeChunkSize));
  if (total > MAX_SYNC_CHUNKS) {
    throw new Error('Nombre de fragments P2P supérieur à la limite autorisée.');
  }
  const frames = [];
  for (let i = 0; i < total; i += 1) {
    frames.push(JSON.stringify({
      kind: 'sync-chunk',
      transferId,
      index: i,
      total,
      data: json.slice(i * safeChunkSize, (i + 1) * safeChunkSize),
    }));
  }
  return frames;
}

export function createChunkReassembler(
  onComplete,
  {
    maxTransferBytes = MAX_SYNC_PAYLOAD_BYTES,
    maxChunks = MAX_SYNC_CHUNKS,
    maxConcurrentTransfers = MAX_CONCURRENT_TRANSFERS,
    transferTtlMs = TRANSFER_TTL_MS,
    nowFn = () => Date.now(),
    onError = () => {},
  } = {}
) {
  const pending = new Map();

  function pruneExpired(now) {
    for (const [id, entry] of pending.entries()) {
      if (now - entry.updatedAt > transferTtlMs) {
        pending.delete(id);
      }
    }
  }

  function reject(reason) {
    try { onError(new Error(reason)); } catch { /* noop */ }
  }

  const receive = (rawMessage) => {
    const now = nowFn();
    pruneExpired(now);

    if (typeof rawMessage === 'string' && rawMessage.length > MAX_SINGLE_FRAME_CHARS && rawMessage.length > maxTransferBytes) {
      reject('Fragment P2P surdimensionné.');
      return false;
    }

    let frame;
    try {
      frame = typeof rawMessage === 'string' ? JSON.parse(rawMessage) : rawMessage;
    } catch {
      reject('Fragment P2P JSON invalide.');
      return false;
    }

    if (!frame || typeof frame !== 'object' || Array.isArray(frame) || !hasSafeObjectStructure(frame, 8)) {
      reject('Structure de fragment P2P invalide.');
      return false;
    }

    if (frame.kind !== 'sync-chunk') {
      return false;
    }

    const transferId = typeof frame.transferId === 'string' ? frame.transferId.trim() : '';
    if (!transferId || !VALID_TRANSFER_ID_RE.test(transferId)) {
      reject('Identifiant de transfert P2P invalide.');
      return false;
    }

    const total = Number(frame.total);
    const index = Number(frame.index);
    if (!Number.isInteger(total) || total < 1 || total > maxChunks) {
      pending.delete(transferId);
      reject('Nombre total de fragments P2P invalide.');
      return false;
    }
    if (!Number.isInteger(index) || index < 0 || index >= total) {
      pending.delete(transferId);
      reject('Index de fragment P2P invalide.');
      return false;
    }

    if (typeof frame.data !== 'string' || frame.data.length > maxTransferBytes) {
      pending.delete(transferId);
      reject('Contenu de fragment P2P invalide ou trop volumineux.');
      return false;
    }

    let entry = pending.get(transferId);
    if (!entry) {
      if (pending.size >= maxConcurrentTransfers) {
        reject('Trop de transferts P2P simultanés en attente.');
        return false;
      }
      entry = {
        total,
        parts: new Array(total),
        received: 0,
        totalBytes: 0,
        createdAt: now,
        updatedAt: now,
      };
      pending.set(transferId, entry);
    } else if (entry.total !== total) {
      pending.delete(transferId);
      reject('Incohérence du nombre de fragments P2P.');
      return false;
    }

    if (entry.parts[index] === undefined) {
      if (entry.totalBytes + frame.data.length > maxTransferBytes) {
        pending.delete(transferId);
        reject('Transfert P2P dépassant la taille maximale autorisée.');
        return false;
      }
      entry.parts[index] = frame.data;
      entry.received += 1;
      entry.totalBytes += frame.data.length;
      entry.updatedAt = now;
    }

    if (entry.received >= entry.total) {
      pending.delete(transferId);
      try {
        const joined = entry.parts.join('');
        if (joined.length > maxTransferBytes) {
          reject('Payload P2P réassemblé trop volumineux.');
          return false;
        }
        const parsed = parseSyncPayload(joined);
        Promise.resolve(onComplete(parsed)).catch((err) => {
          reject(err?.message || 'Erreur lors du traitement du message P2P.');
        });
        return true;
      } catch (err) {
        reject(err?.message || 'Données P2P rejetées.');
        return false;
      }
    }

    return true;
  };

  receive.clear = () => pending.clear();
  receive.getPendingCount = () => {
    pruneExpired(nowFn());
    return pending.size;
  };
  return receive;
}

function waitForIceGathering(pc, timeoutMs = 2500) {
  if (pc.iceGatheringState === 'complete') {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      pc.removeEventListener?.('icegatheringstatechange', onState);
      clearTimeout(timer);
      resolve();
    };
    const onState = () => {
      if (pc.iceGatheringState === 'complete') finish();
    };
    const timer = setTimeout(finish, timeoutMs);
    pc.addEventListener?.('icegatheringstatechange', onState);
  });
}

export function createP2PSyncManager({
  getLocalPayload,
  applyMergedPayload,
  onStateChange = () => {},
  rtcFactory = (config) => {
    if (typeof RTCPeerConnection === 'undefined') {
      throw new Error('WebRTC (RTCPeerConnection) non supporté sur ce navigateur.');
    }
    return new RTCPeerConnection(config);
  },
  iceServers = DEFAULT_ICE_SERVERS,
  iceGatherTimeoutMs = 2500,
} = {}) {
  let pc = null;
  let channel = null;
  let activeReassembler = null;
  let status = 'idle'; // 'idle' | 'creating_offer' | 'awaiting_answer' | 'awaiting_connection' | 'connected' | 'error'
  let offerCode = '';
  let answerCode = '';
  let lastSyncedAt = null;
  let lastError = null;
  let sending = false;

  const emitState = () => {
    onStateChange(getSnapshot());
  };

  function getSnapshot() {
    return {
      status,
      offerCode,
      answerCode,
      lastSyncedAt,
      lastError,
      isConnected: status === 'connected' && channel?.readyState === 'open',
    };
  }

  function sendLocalPayload() {
    if (!channel || channel.readyState !== 'open' || sending) return false;
    sending = true;
    try {
      const localRaw = getLocalPayload();
      const serialized = serializeSyncPayload({
        entries: localRaw.entries,
        activities: localRaw.activities,
        categories: localRaw.categories,
        templates: localRaw.templates || localRaw.activityTemplates || [],
        tombstones: localRaw.tombstones,
        deviceId: localRaw.deviceId || 'local',
      });
      const frames = chunkSyncPayload(serialized);
      for (const frame of frames) {
        channel.send(frame);
      }
      return true;
    } finally {
      sending = false;
    }
  }

  function attachDataChannel(dc) {
    channel = dc;
    activeReassembler = createChunkReassembler(
      async (remotePayload) => {
        try {
          const localRaw = getLocalPayload();
          const merged = mergeSyncPayloads(localRaw, remotePayload);
          await applyMergedPayload(merged);
          lastSyncedAt = new Date().toISOString();
          lastError = null;
          emitState();
        } catch (err) {
          lastError = err?.message || 'Erreur lors de la fusion P2P.';
          status = 'error';
          emitState();
        }
      },
      {
        onError: (err) => {
          lastError = err?.message || 'Message P2P invalide rejeté.';
          emitState();
        },
      }
    );

    dc.onopen = () => {
      status = 'connected';
      lastError = null;
      emitState();
      sendLocalPayload();
    };

    dc.onmessage = (event) => {
      activeReassembler?.(event?.data);
    };

    dc.onclose = () => {
      activeReassembler?.clear?.();
      if (status !== 'idle') {
        status = 'idle';
        emitState();
      }
    };

    dc.onerror = () => {
      lastError = 'Erreur sur le canal de données WebRTC.';
      status = 'error';
      emitState();
    };
  }

  function resetConnection() {
    activeReassembler?.clear?.();
    activeReassembler = null;
    try { channel?.close?.(); } catch { /* noop */ }
    try { pc?.close?.(); } catch { /* noop */ }
    pc = null;
    channel = null;
  }

  async function createOffer() {
    resetConnection();
    status = 'creating_offer';
    offerCode = '';
    answerCode = '';
    lastError = null;
    emitState();

    try {
      pc = rtcFactory({ iceServers });
      const dc = pc.createDataChannel('timetracker-sync', { ordered: true });
      attachDataChannel(dc);

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitForIceGathering(pc, iceGatherTimeoutMs);

      offerCode = encodeSignalToken(pc.localDescription || offer);
      status = 'awaiting_answer';
      emitState();
      return offerCode;
    } catch (err) {
      lastError = err?.message || 'Impossible de créer l’invitation WebRTC.';
      status = 'error';
      emitState();
      throw err;
    }
  }

  async function acceptOfferAndCreateAnswer(rawOfferCode) {
    resetConnection();
    status = 'awaiting_connection';
    offerCode = '';
    answerCode = '';
    lastError = null;
    emitState();

    try {
      const remoteOffer = decodeSignalToken(rawOfferCode);
      if (remoteOffer.type !== 'offer') {
        throw new Error('Le code saisi n’est pas une invitation (offer) P2P valide.');
      }

      pc = rtcFactory({ iceServers });
      pc.ondatachannel = (event) => {
        if (event?.channel) attachDataChannel(event.channel);
      };

      await pc.setRemoteDescription(remoteOffer);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await waitForIceGathering(pc, iceGatherTimeoutMs);

      answerCode = encodeSignalToken(pc.localDescription || answer);
      emitState();
      return answerCode;
    } catch (err) {
      lastError = err?.message || 'Impossible de traiter le code d’invitation P2P.';
      status = 'error';
      emitState();
      throw err;
    }
  }

  async function acceptAnswer(rawAnswerCode) {
    if (!pc) {
      throw new Error('Créez d’abord une invitation P2P sur cet appareil.');
    }
    try {
      const remoteAnswer = decodeSignalToken(rawAnswerCode);
      if (remoteAnswer.type !== 'answer') {
        throw new Error('Le code saisi n’est pas une réponse (answer) P2P valide.');
      }
      await pc.setRemoteDescription(remoteAnswer);
      status = channel?.readyState === 'open' ? 'connected' : 'awaiting_connection';
      lastError = null;
      emitState();
    } catch (err) {
      lastError = err?.message || 'Impossible d’appliquer la réponse P2P.';
      status = 'error';
      emitState();
      throw err;
    }
  }

  function syncNow() {
    const ok = sendLocalPayload();
    if (!ok) {
      throw new Error('Aucun pair WebRTC connecté actuellement.');
    }
    return true;
  }

  function disconnect() {
    resetConnection();
    status = 'idle';
    offerCode = '';
    answerCode = '';
    lastError = null;
    emitState();
  }

  return {
    getSnapshot,
    createOffer,
    acceptOfferAndCreateAnswer,
    acceptAnswer,
    syncNow,
    disconnect,
  };
}
