'use client';

import { useEffect, useRef, useState } from 'react';

/** The browser's speech recognition, where it has one. */
export function useDictation(onWords: (words: string) => void) {
  const [supported, setSupported] = useState(false);
  const [on, setOn] = useState(false);
  const recognition = useRef<any>(null);
  const deliver = useRef(onWords);
  deliver.current = onWords;

  useEffect(() => {
    const Recognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!Recognition) return;
    const r = new Recognition();
    r.continuous = true;
    r.interimResults = true;
    r.lang = 'en-US';
    r.onresult = (event: any) => {
      let heard = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) heard += `${event.results[i][0].transcript} `;
      }
      if (heard) deliver.current(heard);
    };
    r.onend = () => setOn(false);
    recognition.current = r;
    setSupported(true);
    return () => { r.onresult = null; r.onend = null; r.abort?.(); };
  }, []);

  const toggle = () => {
    if (!recognition.current) return;
    if (on) recognition.current.stop();
    else recognition.current.start();
    setOn(!on);
  };

  return { supported, on, toggle };
}
