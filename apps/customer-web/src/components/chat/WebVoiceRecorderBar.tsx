"use client";

import React, { useEffect, useRef } from "react";
import { Trash2, Send } from "lucide-react";
import { formatDurationMs } from "@repo/api";

interface WebVoiceRecorderBarProps {
  durationMs: number;
  levels: number[];
  onCancel: () => void;
  onSend: () => void;
  sending?: boolean;
}

export const WebVoiceRecorderBar: React.FC<WebVoiceRecorderBarProps> = ({
  durationMs,
  levels,
  onCancel,
  onSend,
  sending = false,
}) => {
  const barsContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (barsContainerRef.current) {
      barsContainerRef.current.scrollLeft = barsContainerRef.current.scrollWidth;
    }
  }, [levels.length]);

  const visibleLevels = levels.slice(-36);

  return (
    <div className="flex items-center gap-2.5 bg-rose-50/90 border border-rose-200 rounded-xl px-3 py-2">
      <button
        type="button"
        onClick={onCancel}
        disabled={sending}
        title="Discard voice note"
        className="p-2 text-slate-500 hover:text-rose-600 hover:bg-white rounded-lg transition-colors"
      >
        <Trash2 className="w-4 h-4" />
      </button>

      <div className="flex items-center gap-2 min-w-[74px]">
        <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse flex-shrink-0" />
        <span className="text-xs font-semibold text-rose-700 tabular-nums">
          {formatDurationMs(durationMs)} <span className="text-rose-400 font-normal">/ 3:00</span>
        </span>
      </div>

      <div
        ref={barsContainerRef}
        className="flex-1 flex items-center justify-end gap-[3px] h-8 overflow-hidden px-1"
      >
        {visibleLevels.length === 0 ? (
          <span className="text-xs text-rose-400 italic">Listening...</span>
        ) : (
          visibleLevels.map((lvl, idx) => (
            <div
              key={idx}
              className="w-[3px] rounded-full bg-rose-500 transition-all duration-75 flex-shrink-0"
              style={{ height: `${Math.max(18, Math.round(lvl * 100))}%` }}
            />
          ))
        )}
      </div>

      <button
        type="button"
        onClick={onSend}
        disabled={sending}
        className="bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors flex-shrink-0"
      >
        <Send className="w-3.5 h-3.5" />
        <span>Send</span>
      </button>
    </div>
  );
};

export default WebVoiceRecorderBar;
