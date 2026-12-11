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
        className="bg-white dark:bg-[#151E22] rounded-2xl shadow-2xl w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden border border-[#E4DDD2] dark:border-[#2A393F]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#E4DDD2] dark:border-[#2A393F] flex items-center justify-between gap-3 bg-[#FAF7F2] dark:bg-[#1D292E]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#E7F4F5] dark:bg-[#112D32] text-[#0D6E7A] dark:text-[#38BAC8] flex items-center justify-center flex-shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-[#161A1B] dark:text-[#F2F6F7] truncate">
              {fileName}
            </h3>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-[#151E22] border border-[#E4DDD2] dark:border-[#2A393F] text-[#161A1B] dark:text-[#F2F6F7] hover:bg-[#F1ECE4] dark:hover:bg-[#1D292E] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Open Tab</span>
            </a>
            <a
              href={url}
              download={fileName}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0D6E7A] hover:bg-[#09555F] dark:bg-[#38BAC8] dark:hover:bg-[#289CA9] text-white dark:text-[#0B1618] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#3E484B] dark:text-[#97A8AE] hover:text-[#161A1B] dark:hover:text-[#F2F6F7] hover:bg-[#F1ECE4] dark:hover:bg-[#1D292E] transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Inline PDF Frame */}
        <div className="flex-1 bg-[#F1ECE4] dark:bg-[#0E1417]">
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
