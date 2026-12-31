import { useState, useEffect, useRef, useCallback } from 'react';
import Peer from 'peerjs';
import { generateRoomCode, normalizeRoomCode } from '../utils/story';

const PEER_PREFIX = 'bolohinglish-story-';

/**
 * Lightweight zero-backend live room sync for two (or more) authors.
 * - Uses BroadcastChannel for instant multi-tab sync on the same device.
 * - Uses PeerJS (WebRTC DataChannel) for cross-device live syncing over Netlify.
 */
export function useStoryRoom({ onRemoteEvent, getSnapshot }) {
  const [roomCode, setRoomCode] = useState('');
  const [role, setRole] = useState('solo'); // 'solo' | 'host' | 'guest'
  const [status, setStatus] = useState('idle'); // 'idle' | 'connecting' | 'waiting' | 'connected' | 'error'
  const [error, setError] = useState('');
  const [peerCount, setPeerCount] = useState(0);
  const [remoteLiveStatus, setRemoteLiveStatus] = useState(null);

  const peerRef = useRef(null);
  const connectionsRef = useRef(new Map());
  const channelRef = useRef(null);
  const onRemoteEventRef = useRef(onRemoteEvent);
  const getSnapshotRef = useRef(getSnapshot);
  const clientIdRef = useRef(`client-${Math.random().toString(36).slice(2, 10)}`);
  const liveClearTimerRef = useRef(null);

  useEffect(() => { onRemoteEventRef.current = onRemoteEvent; }, [onRemoteEvent]);
  useEffect(() => { getSnapshotRef.current = getSnapshot; }, [getSnapshot]);

  const sendToAllPeers = useCallback((payload, excludePeerId = null) => {
    for (const [peerId, conn] of connectionsRef.current.entries()) {
      if (peerId === excludePeerId) continue;
      if (conn?.open) {
        try {
          conn.send(payload);
        } catch {
          // ignore transient send errors
        }
      }
    }
  }, []);

  const broadcastEvent = useCallback((type, data = {}) => {
    if (!roomCode) return;
    const message = {
      type,
      data,
      senderId: clientIdRef.current,
      sentAt: Date.now()
    };

    if (channelRef.current) {
      try {
        channelRef.current.postMessage(message);
      } catch {
        // ignore closed channel
      }
    }
    sendToAllPeers(message);
  }, [roomCode, sendToAllPeers]);

  const handleIncomingMessage = useCallback((message, fromPeerId = null) => {
    if (!message || message.senderId === clientIdRef.current) return;

    if (message.type === 'LIVE_STATUS') {
      if (liveClearTimerRef.current) clearTimeout(liveClearTimerRef.current);
      if (message.data?.active) {
        setRemoteLiveStatus(message.data);
        liveClearTimerRef.current = setTimeout(() => {
          setRemoteLiveStatus(null);
        }, 6000);
      } else {
        setRemoteLiveStatus(null);
      }
    } else if (message.type === 'REQUEST_SYNC' && role === 'host') {
      const snapshot = getSnapshotRef.current?.();
      if (snapshot && fromPeerId) {
        const conn = connectionsRef.current.get(fromPeerId);
        if (conn?.open) {
          conn.send({
            type: 'SCENE_SYNC',
            data: { scene: snapshot },
            senderId: clientIdRef.current,
            sentAt: Date.now()
          });
        }
      }
      return;
    } else {
      onRemoteEventRef.current?.(message);
    }

    // If acting as host relay, forward updates to any other connected guests
    if (fromPeerId && role === 'host' && message.type !== 'SCENE_SYNC') {
      sendToAllPeers(message, fromPeerId);
    }
  }, [role, sendToAllPeers]);

  const handleIncomingRef = useRef(handleIncomingMessage);
  useEffect(() => { handleIncomingRef.current = handleIncomingMessage; }, [handleIncomingMessage]);

  const cleanupConnection = useCallback(() => {
    if (liveClearTimerRef.current) {
      clearTimeout(liveClearTimerRef.current);
      liveClearTimerRef.current = null;
    }
    setRemoteLiveStatus(null);
    setPeerCount(0);

    for (const conn of connectionsRef.current.values()) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    connectionsRef.current.clear();

    if (peerRef.current) {
      try {
        peerRef.current.destroy();
      } catch {
        // ignore
      }
      peerRef.current = null;
    }

    if (channelRef.current) {
      try {
        channelRef.current.close();
      } catch {
        // ignore
      }
      channelRef.current = null;
    }
  }, []);

  const leaveRoom = useCallback(() => {
    cleanupConnection();
    setRoomCode('');
    setRole('solo');
    setStatus('idle');
    setError('');
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('room')) {
        url.searchParams.delete('room');
        window.history.replaceState({}, '', url.toString());
      }
    }
  }, [cleanupConnection]);

  const updatePeerCount = useCallback(() => {
    const openCount = [...connectionsRef.current.values()].filter((c) => c.open).length;
    setPeerCount(openCount);
    return openCount;
  }, []);

  const setupBroadcastChannel = useCallback((code) => {
    if (typeof BroadcastChannel === 'undefined') return;
    try {
      const channel = new BroadcastChannel(`${PEER_PREFIX}${code}`);
      channel.onmessage = (event) => {
        handleIncomingRef.current(event.data, null);
      };
      channelRef.current = channel;
    } catch {
      // BroadcastChannel optional fallback
    }
  }, []);

  const hostRoom = useCallback((requestedCode) => {
    const code = normalizeRoomCode(requestedCode) || generateRoomCode(6);
    cleanupConnection();
    setRoomCode(code);
    setRole('host');
    setStatus('connecting');
    setError('');
    setupBroadcastChannel(code);

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('room', code);
      window.history.replaceState({}, '', url.toString());
    }

    try {
      const peer = new Peer(`${PEER_PREFIX}${code}`, {
        debug: 0,
        config: {
          iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' }
          ]
        }
      });

      peer.on('open', () => {
        const count = updatePeerCount();
        setStatus(count > 0 ? 'connected' : 'waiting');
        setError('');
      });

      peer.on('connection', (conn) => {
        connectionsRef.current.set(conn.peer, conn);

        conn.on('open', () => {
          updatePeerCount();
          setStatus('connected');
          setError('');
          // Immediately share current scene snapshot with newly joined author
          const snapshot = getSnapshotRef.current?.();
          if (snapshot) {
            conn.send({
              type: 'SCENE_SYNC',
              data: { scene: snapshot },
              senderId: clientIdRef.current,
              sentAt: Date.now()
            });
          }
        });

        conn.on('data', (data) => {
          handleIncomingRef.current(data, conn.peer);
        });

        conn.on('close', () => {
          connectionsRef.current.delete(conn.peer);
          const count = updatePeerCount();
          setStatus(count > 0 ? 'connected' : 'waiting');
        });

        conn.on('error', () => {
          connectionsRef.current.delete(conn.peer);
          const count = updatePeerCount();
          setStatus(count > 0 ? 'connected' : 'waiting');
        });
      });

      peer.on('error', (err) => {
        if (err?.type === 'unavailable-id') {
          setStatus('error');
          setError(`Room "${code}" is already hosted. Tap Join instead or start a new room.`);
        } else {
          setStatus('error');
          setError('Live peer server unreachable. Multi-tab sync still works, and all lines save locally.');
        }
      });

      peerRef.current = peer;
    } catch {
      setStatus('error');
      setError('Could not start live room sync. Your script is still saved locally.');
    }

    return code;
  }, [cleanupConnection, setupBroadcastChannel, updatePeerCount]);

  const joinRoom = useCallback((rawCode) => {
    const code = normalizeRoomCode(rawCode);
    if (!code || code.length < 4) {
      setError('Enter a valid room code (4–10 letters/numbers).');
      return false;
    }

    cleanupConnection();
    setRoomCode(code);
    setRole('guest');
    setStatus('connecting');
    setError('');
    setupBroadcastChannel(code);

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('room', code);
      window.history.replaceState({}, '', url.toString());
    }

    try {
      const peer = new Peer(undefined, {
        debug: 0,
        config: {
          iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' }
          ]
        }
      });

      peer.on('open', () => {
        const conn = peer.connect(`${PEER_PREFIX}${code}`, { reliable: true });
        connectionsRef.current.set(conn.peer, conn);

        conn.on('open', () => {
          updatePeerCount();
          setStatus('connected');
          setError('');
          conn.send({
            type: 'REQUEST_SYNC',
            data: {},
            senderId: clientIdRef.current,
            sentAt: Date.now()
          });
        });

        conn.on('data', (data) => {
          handleIncomingRef.current(data, conn.peer);
        });

        conn.on('close', () => {
          connectionsRef.current.delete(conn.peer);
          updatePeerCount();
          setStatus('error');
          setError('Host disconnected. Your copy of the script is still saved locally.');
        });

        conn.on('error', () => {
          setStatus('error');
          setError(`Could not reach room "${code}". Check the code or ask the host to keep the tab open.`);
        });
      });

      peer.on('error', (err) => {
        if (err?.type === 'peer-unavailable') {
          setStatus('error');
          setError(`Room "${code}" not found yet. Ask the host to tap Host Live Room first.`);
        } else {
          setStatus('error');
          setError('Could not connect to live room. Keep dictating locally or retry.');
        }
      });

      peerRef.current = peer;
    } catch {
      setStatus('error');
      setError('Could not start live room connection.');
    }

    return true;
  }, [cleanupConnection, setupBroadcastChannel, updatePeerCount]);

  useEffect(() => {
    return () => {
      cleanupConnection();
    };
  }, [cleanupConnection]);

  return {
    roomCode,
    role,
    status,
    error,
    peerCount,
    remoteLiveStatus,
    isInRoom: Boolean(roomCode),
    hostRoom,
    joinRoom,
    leaveRoom,
    broadcastEvent
  };
}
