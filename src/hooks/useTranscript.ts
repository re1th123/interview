import { useCallback, useEffect, useRef, useState } from 'react';
import type { TranscriptEntry } from '../types';
import { useSessionStore } from '../stores/sessionStore';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

const KEEPALIVE_INTERVAL = 15_000; // Send keepalive every 15s
const RECONNECT_DELAY = 2000;
const MAX_RECONNECT_ATTEMPTS = 5;
const CONFIDENCE_THRESHOLD = 0.6;

interface DeepgramWord {
  word: string;
  start: number;
  end: number;
  confidence: number;
}

interface TranscriptState {
  entries: TranscriptEntry[];
  interimEntry: TranscriptEntry | null;
  isReconnecting: boolean;
  error: string | null;
  startTranscription: (sessionId: string, audioStream: MediaStream | null, speaker: 'interviewer' | 'candidate') => void;
  stopTranscription: () => void;
  clearInterim: () => void;
  autoScroll: boolean;
  setAutoScroll: (v: boolean) => void;
}

let segmentCounter = 0;

export default function useTranscript(): TranscriptState {
  const [entries, setEntries] = useState<TranscriptEntry[]>([]);
  const [interimEntry, setInterimEntry] = useState<TranscriptEntry | null>(null);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoScroll, setAutoScroll] = useState(true);

  const wsRef = useRef<WebSocket | null>(null);
  const keepaliveRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const reconnectAttemptRef = useRef(0);
  const sessionIdRef = useRef<string>('');
  const speakerRef = useRef<'interviewer' | 'candidate'>('interviewer');
  const audioContextRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processedSegmentIds = useRef(new Set<string>());

  const closeConnection = useCallback(() => {
    if (keepaliveRef.current) {
      clearInterval(keepaliveRef.current);
      keepaliveRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
  }, []);

  const connectDeepgram = useCallback((apiKey: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const ws = new WebSocket(
      `wss://api.deepgram.com/v1/listen?encoding=linear16&sample_rate=16000&channels=1&interim_results=true&punctuate=true&endpointing=1500`,
      ['token', apiKey]
    );

    ws.onopen = () => {
      setIsReconnecting(false);
      setError(null);
      reconnectAttemptRef.current = 0;

      // Keepalive to prevent timeout during silence
      keepaliveRef.current = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'KeepAlive' }));
        }
      }, KEEPALIVE_INTERVAL);
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'Results') {
          handleDeepgramResult(data);
        }
      } catch {
        // Ignore parse errors
      }
    };

    ws.onclose = (event) => {
      if (event.code !== 1000 && reconnectAttemptRef.current < MAX_RECONNECT_ATTEMPTS) {
        setIsReconnecting(true);
        reconnectAttemptRef.current++;
        setTimeout(() => {
          connectDeepgram(apiKey);
        }, RECONNECT_DELAY);
      }
    };

    ws.onerror = () => {
      setError('Transcription connection error');
    };

    wsRef.current = ws;
  }, []);

  const handleDeepgramResult = useCallback((data: Record<string, unknown>) => {
    const channel = data.channel as Record<string, unknown> | undefined;
    const alternatives = channel?.alternatives as Array<Record<string, unknown>> | undefined;
    if (!alternatives || alternatives.length === 0) return;

    const alt = alternatives[0]!;
    const transcript = (alt.transcript as string) || '';
    if (!transcript.trim()) return;

    const isFinal = data.is_final as boolean;
    const confidence = alt.confidence as number | undefined;
    const words = (alt.words as DeepgramWord[]) || [];
    const lastWord = words.length > 0 ? words[words.length - 1] : null;
    const firstWord = words.length > 0 ? words[0] : null;
    const durationMs = lastWord && firstWord
      ? Math.round(((lastWord.end - firstWord.start) || 0) * 1000)
      : 0;
    const wordCount = words.length;
    const lowConfidence = confidence != null && confidence < CONFIDENCE_THRESHOLD;

    const segmentId = `seg-${sessionIdRef.current}-${++segmentCounter}`;

    if (isFinal) {
      // De-duplicate by checking words hash
      const dedupeKey = transcript.trim().slice(0, 100);
      if (processedSegmentIds.current.has(dedupeKey)) return;
      processedSegmentIds.current.add(dedupeKey);
      // Keep set from growing unbounded
      if (processedSegmentIds.current.size > 500) {
        const arr = Array.from(processedSegmentIds.current);
        processedSegmentIds.current = new Set(arr.slice(-250));
      }

      const timestamp = formatTimestamp(new Date());

      const entry: TranscriptEntry = {
        id: segmentId,
        speaker: speakerRef.current,
        text: transcript.trim(),
        timestamp,
        isProbing: useSessionStore.getState().skillProbingMode,
        durationMs,
      };

      setEntries((prev) => [...prev, entry]);
      setInterimEntry(null);

      // Send to backend for storage + metrics
      fetch(`${SUPABASE_URL}/functions/v1/transcript-relay`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({
          sessionId: sessionIdRef.current,
          speaker: speakerRef.current,
          text: transcript.trim(),
          isFinal: true,
          confidence,
          segmentId,
          wordCount,
          durationMs,
          isProbing: useSessionStore.getState().skillProbingMode,
        }),
      }).catch(() => {});
    } else {
      // Interim result
      setInterimEntry({
        id: 'interim',
        speaker: speakerRef.current,
        text: transcript.trim(),
        timestamp: '',
      });
    }
  }, []);

  const startTranscription = useCallback((sessionId: string, audioStream: MediaStream | null, speaker: 'interviewer' | 'candidate') => {
    sessionIdRef.current = sessionId;
    speakerRef.current = speaker;
    closeConnection();

    // Get Deepgram token
    fetch(`${SUPABASE_URL}/functions/v1/deepgram-token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify({ speaker }),
    })
      .then((res) => res.json())
      .then(({ token, error: tokenError }) => {
        if (tokenError || !token) {
          setError(tokenError || 'Failed to get transcription token');
          return;
        }

        // Connect to Deepgram
        connectDeepgram(token);

        // If we have an audio stream from the video call, pipe it
        if (audioStream) {
          pipeAudioToDeepgram(audioStream);
        }
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to start transcription');
      });
  }, [closeConnection, connectDeepgram]);

  const pipeAudioToDeepgram = useCallback((stream: MediaStream) => {
    mediaStreamRef.current = stream;

    const audioCtx = new AudioContext({ sampleRate: 16000 });
    audioContextRef.current = audioCtx;

    const source = audioCtx.createMediaStreamSource(stream);
    const processor = audioCtx.createScriptProcessor(4096, 1, 1);
    processorRef.current = processor;

    processor.onaudioprocess = (event) => {
      const input = event.inputBuffer.getChannelData(0);
      // Convert float32 to int16
      const int16 = new Int16Array(input.length);
      for (let i = 0; i < input.length; i++) {
        const s = Math.max(-1, Math.min(1, input[i] ?? 0));
        int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
      }

      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(int16.buffer);
      }
    };

    source.connect(processor);
    processor.connect(audioCtx.destination);
  }, []);

  const stopTranscription = useCallback(() => {
    closeConnection();
  }, [closeConnection]);

  const clearInterim = useCallback(() => {
    setInterimEntry(null);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      closeConnection();
    };
  }, [closeConnection]);

  return {
    entries,
    interimEntry,
    isReconnecting,
    error,
    startTranscription,
    stopTranscription,
    clearInterim,
    autoScroll,
    setAutoScroll,
  };
}

function formatTimestamp(date: Date): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  const s = String(date.getSeconds()).padStart(2, '0');
  return `${h}:${m}:${s}`;
}
