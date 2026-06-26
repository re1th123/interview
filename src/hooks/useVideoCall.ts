import { useCallback, useEffect, useRef, useState } from 'react';
import DailyIframe from '@daily-co/daily-js';
import type { ConnectionStatus } from '../types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DailyCall = any;

interface VideoCallState {
  callObject: DailyCall | null;
  connectionStatus: ConnectionStatus;
  isMuted: boolean;
  isCameraOff: boolean;
  remoteDisconnected: boolean;
  audioOnlyFallback: boolean;
  permissionRevoked: boolean;
  reconnectionAttempts: number;
  roomUrl: string | null;
  error: string | null;
  join: (sessionId: string, candidateName: string, role: 'interviewer' | 'candidate') => Promise<void>;
  leave: () => void;
  toggleMute: () => void;
  toggleCamera: () => void;
  retryConnection: () => void;
}

export default function useVideoCall(): VideoCallState {
  const callRef = useRef<DailyCall | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('connected');
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [remoteDisconnected, setRemoteDisconnected] = useState(false);
  const [audioOnlyFallback, setAudioOnlyFallback] = useState(false);
  const [permissionRevoked, setPermissionRevoked] = useState(false);
  const [reconnectionAttempts, setReconnectionAttempts] = useState(0);
  const [roomUrl, setRoomUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [callObject, setCallObject] = useState<DailyCall | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const autoReconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Attach media tracks to video elements
  const attachTracks = useCallback((localEl: HTMLVideoElement | null, remoteEl: HTMLVideoElement | null) => {
    const co = callRef.current;
    if (!co) return;

    const participants = co.participants();
    const local = participants?.local;
    const remote = Object.values(participants || {}).find((p: any) => !(p as any)?.local);

    // Local video
    if (localEl && (local as any)?.tracks?.video?.persistentTrack) {
      localEl.srcObject = new MediaStream([(local as any).tracks.video.persistentTrack]);
    }

    // Remote video
    if (remoteEl && remote) {
      const videoTrack = (remote as any)?.tracks?.video;
      const audioTrack = (remote as any)?.tracks?.audio;
      const tracks: MediaStreamTrack[] = [];

      if (videoTrack?.persistentTrack && videoTrack.state === 'playable') {
        tracks.push(videoTrack.persistentTrack);
      }
      if (audioTrack?.persistentTrack && audioTrack.state === 'playable') {
        tracks.push(audioTrack.persistentTrack);
      }

      if (tracks.length > 0) {
        remoteEl.srcObject = new MediaStream(tracks);
        setRemoteDisconnected(false);
        if (videoTrack?.persistentTrack && videoTrack.state === 'playable') {
          setAudioOnlyFallback(false);
        } else {
          setAudioOnlyFallback(true);
        }
      }
    }
  }, []);

  // Store remote video element ref
  const setRemoteVideoEl = useCallback((el: HTMLVideoElement | null) => {
    remoteVideoRef.current = el;
  }, []);

  const join = useCallback(async (sessionId: string, candidateName: string, role: 'interviewer' | 'candidate') => {
    try {
      setError(null);
      setRemoteDisconnected(false);
      setPermissionRevoked(false);
      setAudioOnlyFallback(false);
      setReconnectionAttempts(0);

      // Create room via edge function
      const res = await fetch(`${SUPABASE_URL}/functions/v1/create-room`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({ sessionId, candidateName, role }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to create room');
      }

      const { roomUrl: url, token } = await res.json();
      setRoomUrl(url);

      // Create Daily call object
      const co = DailyIframe.createCallObject();
      callRef.current = co;
      setCallObject(co);

      // Set up event handlers
      co.on('joined-meeting', () => {
        setConnectionStatus('connected');
        setReconnectionAttempts(0);
      });

      co.on('participant-joined', () => {
        setRemoteDisconnected(false);
      });

      co.on('participant-left', () => {
        setRemoteDisconnected(true);
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = null;
        }
      });

      co.on('left-meeting', () => {
        setRemoteDisconnected(true);
      });

      co.on('network-quality-change', (ev: { quality: number }) => {
        const q = ev.quality;
        if (q >= 80) setConnectionStatus('connected');
        else if (q >= 40) setConnectionStatus('reconnecting');
        else setConnectionStatus('poor');
      });

      co.on('connection-error' as any, () => {
        setConnectionStatus('poor');
        setReconnectionAttempts((prev: number) => {
          const next = prev + 1;
          if (next <= 2) {
            autoReconnectTimerRef.current = setTimeout(() => {
              callRef.current?.join({ url }).catch(() => {});
            }, 3000);
          }
          return next;
        });
      });

      co.on('local-media-permission-revoked' as any, () => {
        setPermissionRevoked(true);
      });

      co.on('track-started', () => {
        // Re-attach tracks when new tracks become available
        // The Interview page handles this via its own effect
      });

      await co.join({
        url,
        token,
        startVideoOff: false,
        startAudioOff: false,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to join call';
      setError(message);
    }
  }, []);

  const leave = useCallback(() => {
    if (autoReconnectTimerRef.current) {
      clearTimeout(autoReconnectTimerRef.current);
    }
    const co = callRef.current;
    if (co) {
      co.leave().catch(() => {});
      co.destroy().catch(() => {});
      callRef.current = null;
      setCallObject(null);
    }
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    setRoomUrl(null);
  }, []);

  const toggleMute = useCallback(() => {
    const co = callRef.current;
    if (!co) return;
    co.setLocalAudio(!isMuted);
    setIsMuted(!isMuted);
  }, [isMuted]);

  const toggleCamera = useCallback(() => {
    const co = callRef.current;
    if (!co) return;
    co.setLocalVideo(isCameraOff);
    setIsCameraOff(!isCameraOff);
  }, [isCameraOff]);

  const retryConnection = useCallback(() => {
    if (!roomUrl) return;
    setReconnectionAttempts(0);
    setConnectionStatus('reconnecting');
    callRef.current?.join({ url: roomUrl }).catch(() => {
      setConnectionStatus('poor');
    });
  }, [roomUrl]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (callRef.current) {
        callRef.current.leave().catch(() => {});
        callRef.current.destroy().catch(() => {});
      }
    };
  }, []);

  return {
    callObject,
    connectionStatus,
    isMuted,
    isCameraOff,
    remoteDisconnected,
    audioOnlyFallback,
    permissionRevoked,
    reconnectionAttempts,
    roomUrl,
    error,
    join,
    leave,
    toggleMute,
    toggleCamera,
    retryConnection,
  };
}
