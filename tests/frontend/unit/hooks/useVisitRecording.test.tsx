import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appendSpeech, useVisitRecording } from '@/hooks/useVisitRecording';
import { openDeepgramSocket, TranscriptionUnavailableError } from '@/lib/deepgram';

vi.mock('@/lib/deepgram', async (original) => ({ ...(await original<typeof import('@/lib/deepgram')>()), openDeepgramSocket: vi.fn() }));

class Socket {
  readyState = 1;
  sent: unknown[] = [];
  onopen?: () => void;
  onmessage?: (e: { data: string }) => void;
  onclose?: (e: { code: number }) => void;
  onerror?: () => void;
  send(data: unknown) { this.sent.push(data); }
  close(code = 1000) { this.readyState = 3; this.onclose?.({ code }); }
  say(speaker: number, transcript: string) {
    this.onmessage?.({ data: JSON.stringify({ is_final: true, channel: { alternatives: [{ transcript, words: [{ speaker }] }] } }) });
  }
}
class Recorder extends EventTarget {
  state = 'inactive';
  start() { this.state = 'recording'; }
  pause() { this.state = 'paused'; }
  resume() { this.state = 'recording'; }
  stop() { this.state = 'inactive'; this.dispatchEvent(new Event('stop')); }
}

const track = { stop: vi.fn() };
const getUserMedia = vi.fn(async () => ({ getTracks: () => [track] }));
let sockets: Socket[];

beforeEach(() => {
  sockets = [];
  track.stop.mockClear();
  vi.stubGlobal('MediaRecorder', Recorder);
  vi.stubGlobal('navigator', { ...navigator, mediaDevices: { getUserMedia } });
  vi.mocked(openDeepgramSocket).mockImplementation(async () => {
    const socket = new Socket();
    sockets.push(socket);
    setTimeout(() => socket.onopen?.());
    return socket as unknown as WebSocket;
  });
});
afterEach(() => vi.unstubAllGlobals());

async function recording(onSpeech = vi.fn()) {
  const hook = renderHook(({ enabled }) => useVisitRecording({ enabled, onSpeech }), { initialProps: { enabled: true } });
  act(() => hook.result.current.start());
  await waitFor(() => expect(hook.result.current.status).toBe('recording'));
  return { ...hook, onSpeech };
}

describe('appendSpeech', () => {
  it('goes on in the same turn while the same person speaks', () => {
    let t = appendSpeech('', 0, 'Any pain?');
    t = appendSpeech(t, 1, 'My knee.');
    t = appendSpeech(t, 1, 'And my hip.');
    expect(t).toBe('Speaker 0: Any pain?\nSpeaker 1: My knee. And my hip.');
    expect(appendSpeech(t, null, 'Mostly.')).toBe(`${t} Mostly.`);
  });
});

describe('useVisitRecording', () => {
  it('passes on what is heard, pauses and resumes', async () => {
    const { result, onSpeech } = await recording();
    act(() => sockets[0].say(1, ' My knee hurts. '));
    expect(onSpeech).toHaveBeenCalledWith(1, 'My knee hurts.');
    act(() => result.current.togglePause());
    expect(result.current.status).toBe('paused');
    act(() => result.current.togglePause());
    expect(result.current.status).toBe('recording');
  });

  it.each([
    ['stopped', (h: Awaited<ReturnType<typeof recording>>) => h.result.current.stop()],
    ['closed', (h: Awaited<ReturnType<typeof recording>>) => h.rerender({ enabled: false })],
    ['unmounted', (h: Awaited<ReturnType<typeof recording>>) => h.unmount()],
    ['broken', () => sockets[0].onerror?.()],
  ])('lets go of the microphone and the socket when %s', async (_, leave) => {
    const hook = await recording();
    act(() => leave(hook));
    expect(track.stop).toHaveBeenCalled();
    expect(sockets[0].readyState).toBe(3);
  });

  it('lets go of a microphone granted after it was called off', async () => {
    let grant = (_: unknown) => {};
    getUserMedia.mockImplementationOnce(() => new Promise((resolve) => { grant = resolve as typeof grant; }));
    const { result } = renderHook(() => useVisitRecording({ enabled: true, onSpeech: vi.fn() }));
    act(() => result.current.start());
    act(() => result.current.stop());
    await act(async () => grant({ getTracks: () => [track] }));
    expect(track.stop).toHaveBeenCalled();
    expect(sockets).toHaveLength(0);
    expect(result.current.status).toBe('idle');
  });

  it('waits for the last words before it ends', async () => {
    const { result, onSpeech } = await recording();
    const [socket] = sockets;
    socket.send = (data) => {
      if (String(data).includes('CloseStream')) { socket.say(0, 'Goodbye.'); socket.close(1000); }
    };
    await act(() => result.current.finish());
    expect(onSpeech).toHaveBeenCalledWith(0, 'Goodbye.');
    expect(result.current.status).toBe('idle');
  });

  it('says why there is no recording', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(openDeepgramSocket).mockRejectedValueOnce(new TranscriptionUnavailableError('no key'));
    const { result } = renderHook(() => useVisitRecording({ enabled: true, onSpeech: vi.fn() }));
    act(() => result.current.start());
    await waitFor(() => expect(result.current.problem).toBe('service'));
    getUserMedia.mockRejectedValueOnce(new Error('denied'));
    act(() => result.current.start());
    await waitFor(() => expect(result.current.problem).toBe('microphone'));
    expect(result.current.status).toBe('idle');
  });
});
