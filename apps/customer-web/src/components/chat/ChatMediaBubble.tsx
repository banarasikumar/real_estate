"use client";

import React, { useEffect, useRef, useState } from "react";
import { Play, Pause, FileText, Download, Eye } from "lucide-react";
import { ChatAttachment, formatFileSize, formatDurationMs, normalizeWaveform } from "@repo/api";

interface WebVoiceNotePlayerProps {
  attachment: ChatAttachment;
  signedUrl?: string;
  isOutgoing: boolean;
  activeAudioId: string | null;
  onActivateAudio: (id: string | null) => void;
}

const SPEEDS = [1, 1.5, 2] as const;

const WebVoiceNotePlayer: React.FC<WebVoiceNotePlayerProps> = ({
  attachment,
  signedUrl,
  isOutgoing,
  activeAudioId,
  onActivateAudio,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [positionMs, setPositionMs] = useState(0);
  const [durationMs, setDurationMs] = useState(attachment.duration_ms || 0);
  const [speedIdx, setSpeedIdx] = useState(0);

  const src = signedUrl || attachment.local_preview_uri || undefined;
  const bars =
    attachment.waveform && attachment.waveform.length > 0
      ? attachment.waveform
      : normalizeWaveform([], 28);

  useEffect(() => {
    if (activeAudioId !== attachment.id && playing && audioRef.current) {
      audioRef.current.pause();
      setPlaying(false);
    }
  }, [activeAudioId, attachment.id, playing]);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio || !src) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
      onActivateAudio(null);
    } else {
      onActivateAudio(attachment.id);
      audio.playbackRate = SPEEDS[speedIdx];
      try {
        await audio.play();
        setPlaying(true);
      } catch (err) {
        console.error("Failed to play voice note:", err);
      }
    }
  };

  const cycleSpeed = () => {
    const nextIdx = (speedIdx + 1) % SPEEDS.length;
    setSpeedIdx(nextIdx);
    if (audioRef.current) {
      audioRef.current.playbackRate = SPEEDS[nextIdx];
    }
  };

  const handleSeek = (barIndex: number) => {
    const audio = audioRef.current;
    if (!audio || !durationMs) return;
    const ratio = (barIndex + 0.5) / bars.length;
    const targetSec = (ratio * durationMs) / 1000;
    audio.currentTime = targetSec;
    setPositionMs(targetSec * 1000);
  };

  const progress = durationMs > 0 ? Math.min(1, positionMs / durationMs) : 0;

  return (
    <div
      className={`flex items-center gap-2.5 min-w-[230px] max-w-[300px] py-1 ${
        isOutgoing ? "text-white dark:text-[#0A221C]" : "text-[#1C1917] dark:text-[#F5F4F0]"
      }`}
    >
      {src && (
        <audio
          ref={audioRef}
          src={src}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) {
              setDurationMs(Math.round(d * 1000));
            }
          }}
          onTimeUpdate={(e) => {
            setPositionMs(Math.round(e.currentTarget.currentTime * 1000));
          }}
          onEnded={() => {
            setPlaying(false);
            setPositionMs(0);
            onActivateAudio(null);
          }}
        />
      )}

      <button
        type="button"
        onClick={togglePlay}
        disabled={!src}
        className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 transition-transform active:scale-95 ${
          isOutgoing
            ? "bg-white dark:bg-[#0A221C] text-[#0D5C4B] dark:text-[#2EC4A0] shadow-sm"
            : "bg-[#0D5C4B] dark:bg-[#2EC4A0] text-white dark:text-[#0A221C] shadow-sm"
        } disabled:opacity-40`}
      >
        {playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
      </button>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-[2.5px] h-7 cursor-pointer">
          {bars.map((val, idx) => {
            const barRatio = (idx + 1) / bars.length;
            const active = barRatio <= progress;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleSeek(idx)}
                className="flex-1 h-full flex items-center justify-center focus:outline-none"
                title="Seek voice note"
              >
                <span
                  className={`w-[2.5px] rounded-full transition-colors ${
                    isOutgoing
                      ? active
                        ? "bg-white dark:bg-[#0A221C]"
                        : "bg-white/40 dark:bg-[#0A221C]/35"
                      : active
                      ? "bg-[#0D5C4B] dark:bg-[#2EC4A0]"
                      : "bg-[#E7E5E0] dark:bg-[#2E2B27]"
                  }`}
                  style={{ height: `${Math.max(18, Math.round(val * 100))}%` }}
                />
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between mt-0.5">
          <span
            className={`text-[10px] tabular-nums ${
              isOutgoing ? "text-white/80 dark:text-[#0A221C]/80" : "text-[#78716C] dark:text-[#A8A29E]"
            }`}
          >
            {playing ? formatDurationMs(positionMs) : formatDurationMs(durationMs)}
          </span>
          <button
            type="button"
            onClick={cycleSpeed}
            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full transition-colors ${
              isOutgoing
                ? "bg-white/20 dark:bg-black/15 text-white dark:text-[#0A221C] hover:bg-white/30"
                : "bg-[#F4F2ED] dark:bg-[#22201D] text-[#57534E] dark:text-[#A8A29E] hover:bg-[#E7E5E0] dark:hover:bg-[#2E2B27]"
            }`}
          >
            {SPEEDS[speedIdx]}x
          </button>
        </div>
      </div>
    </div>
  );
};

interface ChatMediaBubbleProps {
  attachments: ChatAttachment[];
  signedUrls: Record<string, string>;
  isOutgoing: boolean;
  caption?: string;
  activeAudioId: string | null;
  onActivateAudio: (id: string | null) => void;
  onOpenLightbox: (images: { url: string; fileName: string; caption?: string }[], index: number) => void;
  onPreviewPdf: (url: string, fileName: string) => void;
}

const getDocBadge = (fileName: string, mimeType: string) => {
  const lower = `${fileName} ${mimeType}`.toLowerCase();
  if (lower.includes("pdf")) {
    return {
      label: "PDF",
      cls: "bg-red-50 text-[#C53030] border-red-200 dark:bg-red-950/40 dark:text-[#F87171] dark:border-red-900/50",
    };
  }
  if (lower.includes("xls") || lower.includes("sheet") || lower.includes("excel")) {
    return {
      label: "XLS",
      cls: "bg-[#EEF7F4] text-[#0D5C4B] border-[#CBE5DC] dark:bg-[#132A24] dark:text-[#2EC4A0] dark:border-[#1F4B3F]",
    };
  }
  return {
    label: "DOC",
    cls: "bg-[#FAF5EC] text-[#855D2B] border-[#E9D9BF] dark:bg-[#282117] dark:text-[#D6B074] dark:border-[#473923]",
  };
};

export const ChatMediaBubble: React.FC<ChatMediaBubbleProps> = ({
  attachments,
  signedUrls,
  isOutgoing,
  caption,
  activeAudioId,
  onActivateAudio,
  onOpenLightbox,
  onPreviewPdf,
}) => {
  const images = attachments.filter((a) => a.type === "IMAGE");
  const audios = attachments.filter((a) => a.type === "AUDIO");
  const docs = attachments.filter((a) => a.type === "DOCUMENT");

  const resolvedLightboxImages = images
    .map((img) => ({
      url:
        signedUrls[img.storage_path] ||
        (img.thumbnail_path ? signedUrls[img.thumbnail_path] : undefined) ||
        img.local_preview_uri ||
        "",
      fileName: img.file_name,
      caption,
    }))
    .filter((item) => Boolean(item.url));

  const visibleImages = images.slice(0, 4);
  const overflowCount = Math.max(0, images.length - 4);

  return (
    <div className="space-y-2">
      {/* Image Grid */}
      {images.length > 0 && (
        <div
          className={`grid gap-1.5 overflow-hidden rounded-xl ${
            images.length === 1 ? "grid-cols-1" : "grid-cols-2"
          }`}
        >
          {visibleImages.map((img, idx) => {
            const thumbUrl =
              (img.thumbnail_path ? signedUrls[img.thumbnail_path] : undefined) ||
              signedUrls[img.storage_path] ||
              img.local_preview_uri;
            const isFullSpanTop = images.length === 3 && idx === 0;
            const showOverflow = idx === 3 && overflowCount > 0;

            return (
              <button
                key={img.id || idx}
                type="button"
                onClick={() => {
                  if (resolvedLightboxImages.length > 0) {
                    onOpenLightbox(resolvedLightboxImages, idx);
                  }
                }}
                className={`relative overflow-hidden bg-slate-200/70 rounded-lg group focus:outline-none ${
                  images.length === 1
                    ? "w-60 sm:w-64 max-h-64 aspect-[4/3]"
                    : isFullSpanTop
                    ? "col-span-2 h-36 w-full"
                    : "h-28 w-28 sm:w-32"
                }`}
              >
                {thumbUrl ? (
                  <img
                    src={thumbUrl}
                    alt={img.file_name}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                  />
                ) : (
                  <div className="w-full h-full animate-pulse bg-slate-300/60" />
                )}

                {showOverflow && (
                  <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
                    <span className="text-white text-lg font-bold">+{overflowCount}</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Voice Notes */}
      {audios.map((audio) => (
        <WebVoiceNotePlayer
          key={audio.id}
          attachment={audio}
          signedUrl={signedUrls[audio.storage_path]}
          isOutgoing={isOutgoing}
          activeAudioId={activeAudioId}
          onActivateAudio={onActivateAudio}
        />
      ))}

      {/* Documents */}
      {docs.map((doc) => {
        const badge = getDocBadge(doc.file_name, doc.mime_type);
        const docUrl = signedUrls[doc.storage_path] || doc.local_preview_uri;
        const isPdf = badge.label === "PDF";

        return (
          <div
            key={doc.id}
            className={`flex items-center gap-2.5 p-2.5 rounded-xl border min-w-[220px] max-w-[290px] ${
              isOutgoing
                ? "bg-white/15 dark:bg-black/15 border-white/25 dark:border-black/15 text-white dark:text-[#0A221C]"
                : "bg-[#FAF9F6] dark:bg-[#22201D] border-[#E7E5E0] dark:border-[#2E2B27] text-[#1C1917] dark:text-[#F5F4F0]"
            }`}
          >
            <div
              className={`w-9 h-9 rounded-lg border flex items-center justify-center text-[10px] font-extrabold flex-shrink-0 ${badge.cls}`}
            >
              {badge.label}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold truncate">{doc.file_name}</p>
              <p
                className={`text-[10px] ${
                  isOutgoing ? "text-white/80 dark:text-[#0A221C]/75" : "text-[#78716C] dark:text-[#A8A29E]"
                }`}
              >
                {formatFileSize(doc.size_bytes)}
              </p>
            </div>
            <div className="flex items-center gap-1 flex-shrink-0">
              {isPdf && docUrl && (
                <button
                  type="button"
                  onClick={() => onPreviewPdf(docUrl, doc.file_name)}
                  title="Preview PDF"
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    isOutgoing
                      ? "hover:bg-white/20 text-white dark:text-[#0A221C]"
                      : "hover:bg-[#E7E5E0] dark:hover:bg-[#2E2B27] text-[#57534E] dark:text-[#A8A29E]"
                  }`}
                >
                  <Eye className="w-4 h-4" />
                </button>
              )}
              {docUrl ? (
                <a
                  href={docUrl}
                  download={doc.file_name}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Download file"
                  className={`p-1.5 rounded-lg transition-colors ${
                    isOutgoing
                      ? "hover:bg-white/20 text-white dark:text-[#0A221C]"
                      : "hover:bg-[#E7E5E0] dark:hover:bg-[#2E2B27] text-[#57534E] dark:text-[#A8A29E]"
                  }`}
                >
                  <Download className="w-4 h-4" />
                </a>
              ) : (
                <FileText className="w-4 h-4 opacity-50" />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default ChatMediaBubble;
