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
    <div className="flex items-center gap-2.5 bg-[#EEF7F4] dark:bg-[#132A24] border border-[#CBE5DC] dark:border-[#1F4B3F] rounded-xl px-3 py-2">
      <button
        type="button"
        onClick={onCancel}
        disabled={sending}
        title="Discard voice note"
        className="p-2 text-[#57534E] dark:text-[#A8A29E] hover:text-[#C53030] dark:hover:text-[#F87171] hover:bg-white dark:hover:bg-[#181614] rounded-lg transition-colors cursor-pointer"
      >
        <Trash2 className="w-4 h-4" />
      </button>

      <div className="flex items-center gap-2 min-w-[74px]">
        <span className="w-2.5 h-2.5 rounded-full bg-[#0D5C4B] dark:bg-[#2EC4A0] animate-pulse flex-shrink-0" />
        <span className="text-xs font-semibold text-[#0D5C4B] dark:text-[#2EC4A0] tabular-nums">
          {formatDurationMs(durationMs)}{" "}
          <span className="opacity-70 font-normal">/ 3:00</span>
        </span>
      </div>

      <div
        ref={barsContainerRef}
        className="flex-1 flex items-center justify-end gap-[3px] h-8 overflow-hidden px-1"
      >
        {visibleLevels.length === 0 ? (
          <span className="text-xs text-[#0D5C4B]/70 dark:text-[#2EC4A0]/70 italic">
            Listening...
          </span>
        ) : (
          visibleLevels.map((lvl, idx) => (
            <div
              key={idx}
              className="w-[3px] rounded-full bg-[#0D5C4B] dark:bg-[#2EC4A0] transition-all duration-75 flex-shrink-0"
              style={{ height: `${Math.max(18, Math.round(lvl * 100))}%` }}
            />
          ))
        )}
      </div>

      <button
        type="button"
        onClick={onSend}
        disabled={sending}
        className="bg-[#0D5C4B] hover:bg-[#084235] dark:bg-[#2EC4A0] dark:hover:bg-[#22A686] disabled:opacity-50 text-white dark:text-[#0A221C] px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors flex-shrink-0 cursor-pointer"
      >
        <Send className="w-3.5 h-3.5" />
        <span>Send</span>
      </button>
    </div>
  );
};

export default WebVoiceRecorderBar;
