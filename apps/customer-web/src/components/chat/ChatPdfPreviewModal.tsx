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
        className="bg-white dark:bg-[#1C171A] rounded-2xl shadow-2xl w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden border border-[#EAE2DA] dark:border-[#3A2F35]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#EAE2DA] dark:border-[#3A2F35] flex items-center justify-between gap-3 bg-[#FDFBF7] dark:bg-[#261F23]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#FFF0F3] dark:bg-[#351722] text-[#D61F4C] dark:text-[#F43F68] flex items-center justify-center flex-shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-[#1B1618] dark:text-[#FDF9FA] truncate">
              {fileName}
            </h3>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-[#1C171A] border border-[#EAE2DA] dark:border-[#3A2F35] text-[#1B1618] dark:text-[#FDF9FA] hover:bg-[#F5EFEA] dark:hover:bg-[#261F23] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Open Tab</span>
            </a>
            <a
              href={url}
              download={fileName}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#D61F4C] hover:bg-[#AC143B] dark:bg-[#F43F68] dark:hover:bg-[#D61F4C] text-white dark:text-white transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#6D6266] dark:text-[#B8A7AE] hover:text-[#1B1618] dark:hover:text-[#FDF9FA] hover:bg-[#F5EFEA] dark:hover:bg-[#261F23] transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Inline PDF Frame */}
        <div className="flex-1 bg-[#F5EFEA] dark:bg-[#120F11]">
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
