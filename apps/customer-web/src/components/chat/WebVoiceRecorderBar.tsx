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
    <div className="flex items-center gap-2.5 bg-[#FFF0F3] dark:bg-[#351722] border border-[#F7C6D2] dark:border-[#5E2538] rounded-xl px-3 py-2">
      <button
        type="button"
        onClick={onCancel}
        disabled={sending}
        title="Discard voice note"
        className="p-2 text-[#6D6266] dark:text-[#B8A7AE] hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:bg-white dark:hover:bg-[#1C171A] rounded-lg transition-colors cursor-pointer"
      >
        <Trash2 className="w-4 h-4" />
      </button>

      <div className="flex items-center gap-2 min-w-[74px]">
        <span className="w-2.5 h-2.5 rounded-full bg-[#D61F4C] dark:bg-[#F43F68] animate-pulse flex-shrink-0" />
        <span className="text-xs font-semibold text-[#D61F4C] dark:text-[#F43F68] tabular-nums">
          {formatDurationMs(durationMs)}{" "}
          <span className="opacity-70 font-normal">/ 3:00</span>
        </span>
      </div>

      <div
        ref={barsContainerRef}
        className="flex-1 flex items-center justify-end gap-[3px] h-8 overflow-hidden px-1"
      >
        {visibleLevels.length === 0 ? (
          <span className="text-xs text-[#D61F4C]/70 dark:text-[#F43F68]/70 italic">
            Listening...
          </span>
        ) : (
          visibleLevels.map((lvl, idx) => (
            <div
              key={idx}
              className="w-[3px] rounded-full bg-[#D61F4C] dark:bg-[#F43F68] transition-all duration-75 flex-shrink-0"
              style={{ height: `${Math.max(18, Math.round(lvl * 100))}%` }}
            />
          ))
        )}
      </div>

      <button
        type="button"
        onClick={onSend}
        disabled={sending}
        className="bg-[#D61F4C] hover:bg-[#AC143B] dark:bg-[#F43F68] dark:hover:bg-[#D61F4C] disabled:opacity-50 text-white dark:text-white px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors flex-shrink-0 cursor-pointer"
      >
        <Send className="w-3.5 h-3.5" />
        <span>Send</span>
      </button>
    </div>
  );
};

export default WebVoiceRecorderBar;
