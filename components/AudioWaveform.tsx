'use client';

import React, { useEffect, useState } from 'react';

export type VoiceState = 'idle' | 'listening' | 'thinking' | 'speaking';

interface AudioWaveformProps {
  state: VoiceState;
  barCount?: number;
  className?: string;
}

export default function AudioWaveform({
  state,
  barCount = 28,
  className = '',
}: AudioWaveformProps) {
  const [heights, setHeights] = useState<number[]>([]);

  useEffect(() => {
    // Generate initial randomized heights
    const initial = Array.from({ length: barCount }, () => Math.floor(Math.random() * 16) + 8);
    setHeights(initial);

    let interval: NodeJS.Timeout | null = null;

    if (state === 'listening' || state === 'speaking') {
      interval = setInterval(() => {
        setHeights(
          Array.from({ length: barCount }, (_, i) => {
            const factor = Math.sin((i / barCount) * Math.PI);
            if (state === 'listening') {
              return Math.floor(Math.random() * 38 * factor) + 10;
            } else {
              // speaking state: more structured rhythmic waves
              const time = Date.now() / 200;
              const wave = (Math.sin(time + i * 0.4) + 1) * 20 * factor;
              return Math.floor(wave) + 12;
            }
          })
        );
      }, 80);
    } else if (state === 'thinking') {
      interval = setInterval(() => {
        const time = Date.now() / 300;
        setHeights(
          Array.from({ length: barCount }, (_, i) => {
            const wave = (Math.sin(time + i * 0.3) + 1) * 12;
            return Math.floor(wave) + 8;
          })
        );
      }, 100);
    } else {
      // Idle: minimal baseline bars
      setHeights(Array.from({ length: barCount }, () => 8));
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [state, barCount]);

  return (
    <div className={`flex items-center justify-center gap-1.5 h-20 px-4 py-2 ${className}`}>
      {heights.map((height, idx) => {
        let barColor = 'bg-slate-300 dark:bg-slate-700';
        if (state === 'listening') {
          barColor = 'bg-emerald-500 shadow-sm shadow-emerald-500/50';
        } else if (state === 'thinking') {
          barColor = 'bg-amber-400 dark:bg-amber-400 shadow-sm shadow-amber-400/50';
        } else if (state === 'speaking') {
          barColor = 'bg-sky-500 dark:bg-sky-400 shadow-sm shadow-sky-400/50';
        }

        return (
          <div
            key={idx}
            className={`w-1 sm:w-1.5 rounded-full transition-all duration-100 ease-in-out ${barColor}`}
            style={{
              height: `${height}px`,
              opacity: state === 'idle' ? 0.4 : 0.95,
            }}
          />
        );
      })}
    </div>
  );
}
