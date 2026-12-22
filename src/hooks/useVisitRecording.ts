import { useCallback, useEffect, useRef, useState } from 'react';
import { openDeepgramSocket, TranscriptionUnavailableError } from '@/lib/deepgram';

// The microphone and the live transcription of one visit: the audio stream,
// the recorder that cuts it up, and the Deepgram socket that turns it into
// words. Everything is let go on every way out: stop, an error, the panel
// closing, the page going away.

const LISTEN_URL = 'wss://api.deepgram.com/v1/listen?' + new URLSearchParams({
  model: 'nova-3-medical', punctuate: 'true', interim_results: 'true', smart_format: 'true',
  diarize: 'true', utterance_end_ms: '3000', endpointing: 'false', vad_events: 'true',
}).toString();
const KEEP_ALIVE_MS = 5000;
const RECONNECT_MS = 2000;
/** How long the last words are waited for once the visit ends. */
const FLUSH_MS = 1500;

export type RecordingStatus = 'idle' | 'starting' | 'recording' | 'paused';
/** Why there is no recording, when there is none to be had. */
export type RecordingProblem = 'service' | 'microphone' | 'interrupted' | null;

/** A finished stretch of speech, put at the end of the transcript as "Speaker 0: …" lines. */
export function appendSpeech(transcript: string, speaker: number | null, words: string): string {
  if (speaker === null) return transcript + (transcript ? ' ' : '') + words;
  const prefix = `Speaker ${speaker}:`;
  const last = transcript.slice(transcript.lastIndexOf('\n') + 1);
  if (last.trimStart().startsWith(prefix)) return `${transcript} ${words}`;
  return `${transcript}${transcript ? '\n' : ''}${prefix} ${words}`;
}

export function useVisitRecording({ enabled, onSpeech }: { enabled: boolean; onSpeech: (speaker: number | null, words: string) => void }) {
  const [status, setStatusState] = useState<RecordingStatus>('idle');
  const [problem, setProblem] = useState<RecordingProblem>(null);
  const [seconds, setSeconds] = useState(0);
  const [stream, setStream] = useState<MediaStream | null>(null);

  const statusRef = useRef<RecordingStatus>('idle');
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const keepAliveRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const reconnectRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Counts attempts, so a microphone or a socket that arrives after the
  // recording was called off is let go rather than used
  const attemptRef = useRef(0);
  const onSpeechRef = useRef(onSpeech);
  onSpeechRef.current = onSpeech;

  const setStatus = useCallback((next: RecordingStatus) => {
    statusRef.current = next;
    setStatusState(next);
  }, []);

  /** Lets go of the recorder, the microphone and the socket. */
  const release = useCallback(() => {
    attemptRef.current += 1;
    if (keepAliveRef.current) clearInterval(keepAliveRef.current);
    if (reconnectRef.current) clearTimeout(reconnectRef.current);
    keepAliveRef.current = null;
    reconnectRef.current = null;

    const recorder = recorderRef.current;
    recorderRef.current = null;
    try {
      if (recorder && recorder.state !== 'inactive') recorder.stop();
    } catch { /* already stopped */ }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setStream(null);

    const socket = socketRef.current;
    socketRef.current = null;
    try {
      if (socket && socket.readyState <= WebSocket.OPEN) socket.close(1000);
    } catch { /* already closed */ }
  }, []);

  const stop = useCallback(() => {
    release();
    setStatus('idle');
  }, [release, setStatus]);

  const connect = useCallback(async () => {
    const attempt = ++attemptRef.current;
    const calledOff = () => attempt !== attemptRef.current;
    try {
      const audio = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (calledOff()) return audio.getTracks().forEach((track) => track.stop());
      streamRef.current = audio;
      const recorder = new MediaRecorder(audio, { mimeType: 'audio/webm' });
      recorderRef.current = recorder;

      const socket = await openDeepgramSocket(LISTEN_URL);
      if (calledOff()) return socket.close(1000);
      socketRef.current = socket;

      socket.onopen = () => {
        if (socketRef.current !== socket) return;
        keepAliveRef.current = setInterval(() => {
          if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'KeepAlive' }));
        }, KEEP_ALIVE_MS);
        recorder.addEventListener('dataavailable', (event) => {
          if (event.data.size > 0 && socket.readyState === WebSocket.OPEN) socket.send(event.data);
        });
        recorder.start(250);
        setStream(audio);
        setStatus('recording');
      };

      socket.onmessage = (event) => {
        if (typeof event.data !== 'string') return;
        const data = JSON.parse(event.data);
        if (data.type === 'UtteranceEnd' || data.type === 'SpeechStarted') return;
        const heard = data.channel?.alternatives?.[0];
        if (!data.is_final || !heard?.transcript?.trim()) return;
        onSpeechRef.current(heard.words?.[0]?.speaker ?? null, heard.transcript.trim());
      };

      socket.onclose = (event) => {
        if (socketRef.current !== socket) return; // let go on purpose
        const dropped = statusRef.current === 'recording' && event.code !== 1000 && event.code !== 1001;
        release();
        if (!dropped) return setStatus('idle');
        // A dropped line: the audio starts afresh, as a new socket needs its beginning
        setStatus('starting');
        reconnectRef.current = setTimeout(() => void connect(), RECONNECT_MS);
      };

      socket.onerror = () => {
        if (socketRef.current !== socket) return;
        stop();
        setProblem('interrupted');
      };
    } catch (error) {
      if (calledOff()) return;
      console.error('Live transcription did not start:', error);
      stop();
      setProblem(error instanceof TranscriptionUnavailableError ? 'service' : 'microphone');
    }
  }, [release, setStatus, stop]);

  const start = useCallback(() => {
    if (statusRef.current !== 'idle') return;
    setProblem(null);
    setStatus('starting');
    void connect();
  }, [connect, setStatus]);

  const pause = useCallback(() => {
    if (recorderRef.current?.state !== 'recording') return;
    recorderRef.current.pause();
    setStatus('paused');
  }, [setStatus]);

  const togglePause = useCallback(() => {
    if (recorderRef.current?.state === 'paused') {
      recorderRef.current.resume();
      setStatus('recording');
    } else pause();
  }, [pause, setStatus]);

  /** Ends the recording, waiting a moment for the words still on their way. */
  const finish = useCallback(async () => {
    const socket = socketRef.current;
    const recorder = recorderRef.current;
    if (socket?.readyState === WebSocket.OPEN && recorder && recorder.state !== 'inactive') {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, FLUSH_MS);
        socket.onclose = () => { clearTimeout(timer); resolve(); };
        recorder.addEventListener('stop', () => {
          if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'CloseStream' }));
        });
        recorder.stop();
        streamRef.current?.getTracks().forEach((track) => track.stop());
      });
    }
    stop();
  }, [stop]);

  const reset = useCallback(() => {
    if (statusRef.current !== 'idle') stop();
    setSeconds(0);
    setProblem(null);
  }, [stop]);

  // The panel closed: nothing goes on listening
  useEffect(() => {
    if (!enabled && statusRef.current !== 'idle') stop();
  }, [enabled, stop]);

  // Nor after the panel is gone
  useEffect(() => release, [release]);

  // A hidden tab pauses, so nothing is recorded that nobody is watching
  useEffect(() => {
    const onVisibility = () => { if (document.hidden) pause(); };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [pause]);

  useEffect(() => {
    if (status !== 'recording') return;
    const from = Date.now() - seconds * 1000;
    const id = setInterval(() => setSeconds((Date.now() - from) / 1000), 500);
    return () => clearInterval(id);
    // The clock runs on from where it stood when the recording resumed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  return { status, problem, seconds, stream, start, stop, finish, togglePause, reset };
}
