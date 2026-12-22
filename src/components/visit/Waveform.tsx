'use client';
import * as React from 'react';

const BARS = 18;

/** The voices as the microphone hears them, in the bars the demo draws. */
export default function Waveform({ stream, moving }: { stream: MediaStream | null; moving: boolean }) {
  const root = React.useRef<HTMLSpanElement>(null);

  React.useEffect(() => {
    if (!stream || !moving) return;
    const audio = new AudioContext();
    const analyser = audio.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.75;
    const source = audio.createMediaStreamSource(stream);
    source.connect(analyser);
    const levels = new Uint8Array(analyser.frequencyBinCount);
    let frame = 0;
    const draw = () => {
      analyser.getByteFrequencyData(levels);
      const bars = root.current?.children;
      for (let i = 0; bars && i < BARS; i++) {
        // Speech sits in the lower half of the spectrum; the middle bars take the lowest of it
        const bin = 1 + Math.abs(i - (BARS - 1) / 2) * 4;
        (bars[i] as HTMLElement).style.transform = `scaleY(${Math.max(0.12, levels[Math.round(bin)] / 255)})`;
      }
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(frame);
      source.disconnect();
      void audio.close();
    };
  }, [stream, moving]);

  return (
    <span ref={root} className="flex h-6 items-center gap-[3px]">
      {Array.from({ length: BARS }, (_, i) => (
        <span key={i} className={moving ? 'h-full w-[2.5px] rounded-full bg-iris opacity-85' : 'h-full w-[2.5px] rounded-full bg-iris opacity-35'} style={{ transform: 'scaleY(0.12)' }} />
      ))}
    </span>
  );
}
