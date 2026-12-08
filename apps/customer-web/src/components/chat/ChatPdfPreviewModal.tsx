"use client";

import React, { useEffect } from "react";
import { X, Download, ExternalLink, FileText } from "lucide-react";

interface ChatPdfPreviewModalProps {
  isOpen: boolean;
  url: string | null;
  fileName: string;
  onClose: () => void;
}

export const ChatPdfPreviewModal: React.FC<ChatPdfPreviewModalProps> = ({
  isOpen,
  url,
  fileName,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen || !url) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-3 md:p-6"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#181614] rounded-2xl shadow-2xl w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden border border-[#E7E5E0] dark:border-[#2E2B27]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#E7E5E0] dark:border-[#2E2B27] flex items-center justify-between gap-3 bg-[#FAF9F6] dark:bg-[#22201D]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#EEF7F4] dark:bg-[#132A24] text-[#0D5C4B] dark:text-[#2EC4A0] flex items-center justify-center flex-shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F4F0] truncate">
              {fileName}
            </h3>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-[#181614] border border-[#E7E5E0] dark:border-[#2E2B27] text-[#1C1917] dark:text-[#F5F4F0] hover:bg-[#F4F2ED] dark:hover:bg-[#22201D] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Open Tab</span>
            </a>
            <a
              href={url}
              download={fileName}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0D5C4B] hover:bg-[#084235] dark:bg-[#2EC4A0] dark:hover:bg-[#22A686] text-white dark:text-[#0A221C] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#F5F4F0] hover:bg-[#F4F2ED] dark:hover:bg-[#22201D] transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Inline PDF Frame */}
        <div className="flex-1 bg-[#F4F2ED] dark:bg-[#121110]">
          <iframe
            src={url}
            title={fileName}
            className="w-full h-full border-0"
          />
        </div>
      </div>
    </div>
  );
};

export default ChatPdfPreviewModal;
