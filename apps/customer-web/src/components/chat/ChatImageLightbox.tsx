"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { X, ChevronLeft, ChevronRight, Download, ZoomIn, ZoomOut } from "lucide-react";
import IOSZoomableWebStage, { type ExternalZoomCommand } from "../ui/IOSZoomableWebStage";

export interface LightboxImageItem {
  url: string;
  fileName: string;
  caption?: string;
}

interface ChatImageLightboxProps {
  isOpen: boolean;
  images: LightboxImageItem[];
  initialIndex?: number;
  onClose: () => void;
}

export const ChatImageLightbox: React.FC<ChatImageLightboxProps> = ({
  isOpen,
  images,
  initialIndex = 0,
  onClose,
}) => {
  const [index, setIndex] = useState(initialIndex);
  const [zoomed, setZoomed] = useState(false);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [zoomCmd, setZoomCmd] = useState<ExternalZoomCommand | null>(null);
  const zoomCmdCounterRef = useRef(0);

  useEffect(() => {
    if (isOpen) {
      setIndex(Math.min(Math.max(0, initialIndex), Math.max(0, images.length - 1)));
      setZoomed(false);
      setChromeVisible(true);
      setZoomCmd(null);
    }
  }, [isOpen, initialIndex, images.length]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") {
        setZoomed(false);
        setChromeVisible(true);
        setIndex((i) => Math.max(0, i - 1));
      } else if (e.key === "ArrowRight") {
        setZoomed(false);
        setChromeVisible(true);
        setIndex((i) => Math.min(images.length - 1, i + 1));
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, images.length, onClose]);

  const handleZoomChange = useCallback((nextZoomed: boolean) => {
    setZoomed(nextZoomed);
    setChromeVisible(!nextZoomed);
  }, []);

  const handleToggleZoomBtn = useCallback(() => {
    zoomCmdCounterRef.current += 1;
    setZoomCmd({
      id: zoomCmdCounterRef.current,
      targetScale: zoomed ? 1 : 2.5,
    });
  }, [zoomed]);

  if (!isOpen || images.length === 0) return null;

  const current = images[index] || images[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/95 backdrop-blur-sm select-none text-white"
      role="dialog"
      aria-modal="true"
      aria-label="Chat image viewer"
    >
      {/* Full-bleed iOS zoom stage */}
      <div className="absolute inset-0">
        <IOSZoomableWebStage
          src={current.url}
          alt={current.fileName}
          resetKey={`${current.url}-${index}`}
          externalZoomCommand={zoomCmd}
          onZoomChange={handleZoomChange}
          onSingleClick={() => setChromeVisible((v) => !v)}
          imgClassName="max-h-[78vh] max-w-[90vw]"
        />
      </div>

      {/* Top Toolbar */}
      <div
        className={`absolute top-0 inset-x-0 z-20 flex items-center justify-between px-4 md:px-6 py-4 text-white border-b border-white/10 bg-black/55 backdrop-blur-xl transition-opacity duration-200 ${
          chromeVisible ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
            title="Close (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">{current.fileName}</p>
            <p className="text-xs text-white/60">
              {index + 1} of {images.length}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleZoomBtn}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
            title={zoomed ? "Reset zoom" : "Zoom in"}
          >
            {zoomed ? <ZoomOut className="w-5 h-5" /> : <ZoomIn className="w-5 h-5" />}
          </button>
          <a
            href={current.url}
            download={current.fileName}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold transition-colors"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Download</span>
          </a>
        </div>
      </div>

      {/* Prev / Next Navigation */}
      {images.length > 1 && index > 0 && (
        <button
          type="button"
          onClick={() => {
            setZoomed(false);
            setChromeVisible(true);
            setIndex((i) => Math.max(0, i - 1));
          }}
          className={`absolute left-4 top-1/2 -translate-y-1/2 z-20 p-3 rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/15 transition-all duration-200 cursor-pointer ${
            chromeVisible ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
          title="Previous"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>
      )}

      {images.length > 1 && index < images.length - 1 && (
        <button
          type="button"
          onClick={() => {
            setZoomed(false);
            setChromeVisible(true);
            setIndex((i) => Math.min(images.length - 1, i + 1));
          }}
          className={`absolute right-4 top-1/2 -translate-y-1/2 z-20 p-3 rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/15 transition-all duration-200 cursor-pointer ${
            chromeVisible ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
          title="Next"
        >
          <ChevronRight className="w-6 h-6" />
        </button>
      )}

      {/* Caption Bar */}
      {current.caption && (
        <div
          className={`absolute bottom-0 inset-x-0 z-20 px-6 py-3 text-center text-sm text-white/90 bg-black/60 backdrop-blur-xl border-t border-white/10 transition-opacity duration-200 ${
            chromeVisible ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {current.caption}
        </div>
      )}
    </div>
  );
};

export default ChatImageLightbox;
