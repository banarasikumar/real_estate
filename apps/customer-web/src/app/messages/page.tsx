"use client";

import React, { useState, useEffect, useLayoutEffect, useMemo, useRef, Suspense, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Plus,
  Image as ImageIcon,
  FileText,
  Mic,
  ArrowUp,
  X,
  UploadCloud,
} from "lucide-react";
import {
  useAuth,
  useInboxStore,
  useChatThreadStore,
  getInboxBootstrap,
  applyInboxBootstrap,
  acquireUserChatRealtime,
  getConversationMessagesPage,
  sendChatMessage,
  markMessagesAsDelivered,
  markConversationMessagesAsRead,
  uploadChatAttachment,
  getSignedChatAttachmentUrls,
  deleteChatAttachment,
  getMessageAttachments,
  deriveMessageType,
  formatMessagePreview,
  collectChatAttachmentPaths,
  setActiveOpenThreadId,
  setThreadMessages,
  prependThreadMessages,
  setThreadSignedUrls,
  updateThreadPreviewInStore,
  markThreadReadInStore,
  hydrateInboxFromCache,
  hydrateThreadFromCache,
  registerChatPersistenceBridge,
  formatTime12h,
  formatInboxRelativeTime,
  parseWhatsAppFormatting,
  stripWhatsAppFormatting,
  CHAT_ATTACHMENT_LIMITS,
  formatFileSize,
  Conversation,
  ChatMessage,
  ChatAttachment,
  type FormattedTextSegment,
} from "@repo/api";
import MessageStatusTicks from "../../components/MessageStatusTicks";
import {
  StagedWebAttachment,
  compressWebImage,
  stageWebDocument,
  revokeStagedWebAttachmentUrls,
  WebVoiceRecorder,
} from "../../components/chat/webChatMediaUtils";
import ChatMediaBubble from "../../components/chat/ChatMediaBubble";
import ChatImageLightbox, { type LightboxImageItem } from "../../components/chat/ChatImageLightbox";
import ChatPdfPreviewModal from "../../components/chat/ChatPdfPreviewModal";
import WebVoiceRecorderBar from "../../components/chat/WebVoiceRecorderBar";

const QUICK_REPLIES = [
  "Is this property still available?",
  "Can I schedule a physical tour this weekend?",
  "Are pets allowed in this property?",
  "Is the price negotiable?",
];

const WEB_INBOX_KEY_PREFIX = "agy_web_inbox_v1_";
const WEB_THREAD_KEY_PREFIX = "agy_web_thread_v1_";
let webBridgeRegistered = false;

function ensureWebPersistenceBridge() {
  if (webBridgeRegistered || typeof window === "undefined") return;
  webBridgeRegistered = true;
  registerChatPersistenceBridge({
    onInboxChanged: (userId, conversations, unreadCounts) => {
      try {
        window.sessionStorage.setItem(
          `${WEB_INBOX_KEY_PREFIX}${userId}`,
          JSON.stringify({ conversations: conversations.slice(0, 40), unreadCounts })
        );
      } catch {
        // ignore storage quota errors
      }
    },
    onThreadChanged: (threadId, messages, hasMore) => {
      try {
        const tail = messages
          .filter((m) => !m.id.startsWith("temp-") && !m.id.startsWith("temp_"))
          .slice(-30);
        window.sessionStorage.setItem(
          `${WEB_THREAD_KEY_PREFIX}${threadId}`,
          JSON.stringify({ messages: tail, hasMore })
        );
      } catch {
        // ignore storage quota errors
      }
    },
  });
}

function hydrateWebChatFromSession(userId?: string | null) {
  if (!userId || typeof window === "undefined") return;
  ensureWebPersistenceBridge();
  try {
    const rawInbox = window.sessionStorage.getItem(`${WEB_INBOX_KEY_PREFIX}${userId}`);
    if (!rawInbox) return;
    const parsedInbox = JSON.parse(rawInbox) as {
      conversations?: Conversation[];
      unreadCounts?: Record<string, number>;
    };
    if (!Array.isArray(parsedInbox?.conversations) || parsedInbox.conversations.length === 0) {
      return;
    }
    hydrateInboxFromCache(userId, parsedInbox.conversations, parsedInbox.unreadCounts);
    for (const conv of parsedInbox.conversations.slice(0, 20)) {
      const rawThread = window.sessionStorage.getItem(`${WEB_THREAD_KEY_PREFIX}${conv.id}`);
      if (!rawThread) continue;
      const parsedThread = JSON.parse(rawThread) as {
        messages?: ChatMessage[];
        hasMore?: boolean;
      };
      if (Array.isArray(parsedThread?.messages)) {
        hydrateThreadFromCache(conv.id, parsedThread.messages, Boolean(parsedThread.hasMore));
      }
    }
  } catch {
    // ignore corrupted cache
  }
}

function renderWebFormattedText(text: string, isUser: boolean): React.ReactNode {
  const segments = parseWhatsAppFormatting(text, { preserveMarkers: false });
  if (segments.length === 0) return text;
  return segments.map((seg: FormattedTextSegment, idx: number) => {
    const classes: string[] = [];
    if (seg.bold) classes.push("font-bold");
    if (seg.italic) classes.push("italic");
    if (seg.strikethrough) classes.push("line-through");
    if (seg.monospace || seg.codeBlock) {
      classes.push(
        "font-mono text-[13px] px-1 py-0.5 rounded",
        isUser ? "bg-white/20" : "bg-slate-900/[0.06]"
      );
    }
    return classes.length > 0 ? (
      <span key={idx} className={classes.join(" ")}>
        {seg.text}
      </span>
    ) : (
      <React.Fragment key={idx}>{seg.text}</React.Fragment>
    );
  });
}

function MessagesContent() {
  const { session } = useAuth();
  const userId = session?.user?.id ?? null;
  const searchParams = useSearchParams();
  const targetConvId = searchParams.get("conversationId");

  const {
    conversations,
    unreadCounts,
    bootstrapped,
  } = useInboxStore(userId);

  const [activeConvId, setActiveConvId] = useState<string | null>(targetConvId);
  const {
    messages,
    hasMore,
    signedUrls,
    hydrated: activeThreadHydrated,
  } = useChatThreadStore(activeConvId);

  const [inputMessage, setInputMessage] = useState("");
  const [loadingColdMessages, setLoadingColdMessages] = useState(false);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendLaunchPulse, setSendLaunchPulse] = useState(0);
  const [mobileChatOpen, setMobileChatOpen] = useState(Boolean(targetConvId));
  const [searchQuery, setSearchQuery] = useState("");

  const loadingConvs = Boolean(userId && !bootstrapped && conversations.length === 0);

  // Rich media chat state
  const [stagedAttachments, setStagedAttachments] = useState<StagedWebAttachment[]>([]);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [processingMedia, setProcessingMedia] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [activeAudioId, setActiveAudioId] = useState<string | null>(null);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [recordingDurationMs, setRecordingDurationMs] = useState(0);
  const [recordingLevels, setRecordingLevels] = useState<number[]>([]);
  const [lightboxState, setLightboxState] = useState<{
    isOpen: boolean;
    images: LightboxImageItem[];
    initialIndex: number;
  }>({ isOpen: false, images: [], initialIndex: 0 });
  const [pdfPreviewState, setPdfPreviewState] = useState<{
    isOpen: boolean;
    url: string | null;
    fileName: string;
  }>({ isOpen: false, url: null, fileName: "" });

  const messagesFeedRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const voiceRecorderRef = useRef<WebVoiceRecorder | null>(null);
  const dragDepthRef = useRef(0);
  const loadingEarlierRef = useRef(false);
  const initialScrollReadyRef = useRef(false);
  const pendingScrollRestoreRef = useRef<{ prevHeight: number; prevTop: number } | null>(null);
  const liveAnimatedMsgIdsRef = useRef<Set<string>>(new Set());
  const seenMessageKeysRef = useRef<Set<string>>(new Set());
  const initializedConvIdRef = useRef<string | null>(null);
  const prevLastMsgKeyRef = useRef<string | null>(null);
  const pendingIncomingScrollRef = useRef(false);
  const retryPayloadMapRef = useRef<
    Map<string, { staged?: StagedWebAttachment[]; uploaded?: ChatAttachment[] }>
  >(new Map());

  const hydrateSignedUrls = useCallback(
    async (msgs: ChatMessage[], convId: string, existing: Record<string, string>) => {
      const paths = collectChatAttachmentPaths(msgs);
      if (paths.length === 0) return;
      const missing = paths.filter((p) => !existing[p]);
      if (missing.length === 0) return;
      const map = await getSignedChatAttachmentUrls(missing);
      if (Object.keys(map).length > 0) {
        setThreadSignedUrls(convId, map);
      }
    },
    []
  );

  const showMediaNotice = useCallback((msg: string) => {
    setMediaNotice(msg);
    setTimeout(() => {
      setMediaNotice((curr) => (curr === msg ? null : curr));
    }, 4000);
  }, []);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "auto") => {
    messagesEndRef.current?.scrollIntoView({ behavior, block: "end" });
  }, []);

  // Hydrate cached session & bootstrap conversations + latest 30 text messages in 1 trip
  useEffect(() => {
    if (!userId) return;
    hydrateWebChatFromSession(userId);
    let active = true;

    getInboxBootstrap(userId, 30)
      .then((bootstrap) => {
        if (!active) return;
        applyInboxBootstrap(userId, bootstrap);
        if (targetConvId && bootstrap.conversations.some((c) => c.id === targetConvId)) {
          setActiveConvId(targetConvId);
          setMobileChatOpen(true);
        } else if (bootstrap.conversations.length > 0) {
          setActiveConvId((prev) => prev || bootstrap.conversations[0].id);
        }
      })
      .catch((err) => {
        console.error("Error bootstrapping conversations:", err);
      });

    const unsubRealtime = acquireUserChatRealtime(userId);
    return () => {
      active = false;
      unsubRealtime();
    };
  }, [userId, targetConvId]);

  useEffect(() => {
    if (!activeConvId && conversations.length > 0) {
      if (targetConvId && conversations.some((c) => c.id === targetConvId)) {
        setActiveConvId(targetConvId);
        setMobileChatOpen(true);
      } else {
        setActiveConvId(conversations[0].id);
      }
    }
  }, [activeConvId, conversations, targetConvId]);

  // Reset transient UI and mark active open thread strictly when switching conversations
  useEffect(() => {
    initialScrollReadyRef.current = false;
    liveAnimatedMsgIdsRef.current.clear();
    seenMessageKeysRef.current.clear();
    initializedConvIdRef.current = null;
    prevLastMsgKeyRef.current = null;
    pendingIncomingScrollRef.current = false;
    setStagedAttachments((prev) => {
      revokeStagedWebAttachmentUrls(prev);
      return [];
    });
    setAttachMenuOpen(false);
    setActiveAudioId(null);
    if (voiceRecorderRef.current) {
      voiceRecorderRef.current.cancel();
      voiceRecorderRef.current = null;
    }
    setIsRecordingVoice(false);
    setLoadingEarlier(false);
    loadingEarlierRef.current = false;
    pendingScrollRestoreRef.current = null;

    if (!activeConvId) {
      setActiveOpenThreadId(null);
      setLoadingColdMessages(false);
      return;
    }

    setActiveOpenThreadId(activeConvId);
    if (userId) {
      markThreadReadInStore(userId, activeConvId);
      markMessagesAsDelivered(activeConvId, userId).catch(() => undefined);
      markConversationMessagesAsRead(activeConvId, userId).catch(() => undefined);
    }

    return () => {
      setActiveOpenThreadId(null);
      if (voiceRecorderRef.current) {
        voiceRecorderRef.current.cancel();
        voiceRecorderRef.current = null;
      }
    };
  }, [activeConvId, userId]);

  // Cold-fetch when unhydrated and anchor feed to bottom before enabling scroll-up pagination
  useEffect(() => {
    if (!activeConvId) return;
    let isMounted = true;

    const anchorBottom = () => {
      requestAnimationFrame(() => {
        if (!isMounted) return;
        const el = messagesFeedRef.current;
        if (el) {
          el.scrollTop = el.scrollHeight;
        } else {
          scrollToBottom("auto");
        }
        initialScrollReadyRef.current = true;
      });
    };

    if (!activeThreadHydrated) {
      setLoadingColdMessages(true);
      getConversationMessagesPage(activeConvId, { limit: 30 })
        .then((page) => {
          if (!isMounted) return;
          setThreadMessages(activeConvId, page.messages, page.hasMore);
          setLoadingColdMessages(false);
          anchorBottom();
        })
        .catch(() => {
          if (isMounted) setLoadingColdMessages(false);
        });
    } else {
      setLoadingColdMessages(false);
      anchorBottom();
    }

    return () => {
      isMounted = false;
    };
  }, [activeConvId, activeThreadHydrated, scrollToBottom]);

  // Lazy signed-URL hydration ONLY for active conversation when it has attachments
  useEffect(() => {
    if (!activeConvId || messages.length === 0) return;
    hydrateSignedUrls(messages, activeConvId, signedUrls).catch(() => undefined);
  }, [activeConvId, messages, signedUrls, hydrateSignedUrls]);

  // Preserve scroll position synchronously before paint when prepending older messages
  useLayoutEffect(() => {
    if (!pendingScrollRestoreRef.current || !messagesFeedRef.current) return;
    const { prevHeight, prevTop } = pendingScrollRestoreRef.current;
    pendingScrollRestoreRef.current = null;
    const delta = messagesFeedRef.current.scrollHeight - prevHeight;
    if (delta > 0) {
      messagesFeedRef.current.scrollTop = prevTop + delta;
    }
  }, [messages.length]);

  useMemo(() => {
    const totalLen = messages.length;
    if (!activeConvId) return;

    if (initializedConvIdRef.current !== activeConvId) {
      if (totalLen > 0 || activeThreadHydrated) {
        for (let i = 0; i < totalLen; i += 1) {
          const m = messages[i];
          const k = m.client_temp_id || m.id;
          if (k) seenMessageKeysRef.current.add(k);
        }
        prevLastMsgKeyRef.current =
          totalLen > 0
            ? messages[totalLen - 1].client_temp_id || messages[totalLen - 1].id || null
            : null;
        initializedConvIdRef.current = activeConvId;
      }
      return;
    }

    if (totalLen === 0) return;
    let prevTailIdx = -1;
    if (prevLastMsgKeyRef.current !== null) {
      for (let i = totalLen - 1; i >= 0; i -= 1) {
        const k = messages[i].client_temp_id || messages[i].id;
        if (k === prevLastMsgKeyRef.current) {
          prevTailIdx = i;
          break;
        }
      }
    }
    const startIdx =
      prevLastMsgKeyRef.current === null
        ? 0
        : prevTailIdx !== -1
          ? prevTailIdx + 1
          : totalLen;
    for (let i = startIdx; i < totalLen; i += 1) {
      const m = messages[i];
      const k = m.client_temp_id || m.id;
      if (k && !seenMessageKeysRef.current.has(k)) {
        seenMessageKeysRef.current.add(k);
        liveAnimatedMsgIdsRef.current.add(k);
        if (m.id) liveAnimatedMsgIdsRef.current.add(m.id);
        if (m.sender_id !== userId) {
          pendingIncomingScrollRef.current = true;
        }
      }
    }
    for (let i = 0; i < totalLen; i += 1) {
      const k = messages[i].client_temp_id || messages[i].id;
      if (k) seenMessageKeysRef.current.add(k);
    }
    prevLastMsgKeyRef.current =
      messages[totalLen - 1].client_temp_id || messages[totalLen - 1].id || null;
  }, [messages, activeConvId, activeThreadHydrated, userId]);

  const latestMsgKey =
    messages.length > 0
      ? messages[messages.length - 1].client_temp_id || messages[messages.length - 1].id || ""
      : "";

  useEffect(() => {
    if (!pendingIncomingScrollRef.current) return;
    pendingIncomingScrollRef.current = false;
    const el = messagesFeedRef.current;
    if (!el || el.scrollHeight - el.scrollTop - el.clientHeight < 140) {
      requestAnimationFrame(() => scrollToBottom("smooth"));
    }
  }, [messages.length, latestMsgKey, scrollToBottom]);

  const handleFeedScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      if (
        !initialScrollReadyRef.current ||
        !activeConvId ||
        !hasMore ||
        loadingEarlierRef.current ||
        messages.length === 0
      ) {
        return;
      }
      const el = e.currentTarget;
      if (el.scrollTop > 80) return;
      const oldestCreatedAt = messages[0]?.created_at;
      if (!oldestCreatedAt) return;

      loadingEarlierRef.current = true;
      setLoadingEarlier(true);
      pendingScrollRestoreRef.current = {
        prevHeight: el.scrollHeight,
        prevTop: el.scrollTop,
      };

      getConversationMessagesPage(activeConvId, {
        limit: 30,
        before: oldestCreatedAt,
      })
        .then((page) => {
          prependThreadMessages(activeConvId, page.messages, page.hasMore);
        })
        .catch(() => {
          pendingScrollRestoreRef.current = null;
        })
        .finally(() => {
          loadingEarlierRef.current = false;
          setLoadingEarlier(false);
        });
    },
    [activeConvId, hasMore, messages]
  );

  const toOptimisticAttachments = (staged: StagedWebAttachment[]): ChatAttachment[] =>
    staged.map((s) => ({
      id: s.localId,
      type: s.type,
      storage_path: "",
      thumbnail_path: null,
      file_name: s.fileName,
      mime_type: s.mimeType,
      size_bytes: s.sizeBytes,
      width: s.width ?? null,
      height: s.height ?? null,
      duration_ms: s.durationMs ?? null,
      waveform: s.waveform ?? null,
      local_preview_uri: s.localUrl,
    }));

  const uploadStagedBatch = async (
    convId: string,
    staged: StagedWebAttachment[]
  ): Promise<ChatAttachment[]> => {
    const uploaded: ChatAttachment[] = [];
    try {
      for (const item of staged) {
        const res = await uploadChatAttachment({
          conversationId: convId,
          type: item.type,
          fileName: item.fileName,
          mimeType: item.mimeType,
          sizeBytes: item.sizeBytes,
          body: item.blob,
          thumbnailBody: item.thumbnailBlob,
          thumbnailMimeType: item.thumbnailBlob ? "image/jpeg" : undefined,
          width: item.width,
          height: item.height,
          durationMs: item.durationMs,
          waveform: item.waveform,
        });
        if (!res.success || !res.attachment) {
          throw new Error(
            typeof res.error === "string"
              ? res.error
              : res.error?.message || `Failed to upload ${item.fileName}`
          );
        }
        uploaded.push({ ...res.attachment, local_preview_uri: item.localUrl });
      }
      return uploaded;
    } catch (err) {
      for (const partial of uploaded) {
        deleteChatAttachment(partial.storage_path, partial.thumbnail_path).catch(() => undefined);
      }
      throw err;
    }
  };

  // Handle Send Message (supports text, media attachments, or both)
  const handleSendMessage = async (
    textToSend?: string,
    overrideStaged?: StagedWebAttachment[]
  ) => {
    const activeStaged = overrideStaged || stagedAttachments;
    const hasStaged = activeStaged.length > 0;
    const text = (textToSend !== undefined ? textToSend : inputMessage).trim();
    if ((!text && !hasStaged) || !activeConvId || !session?.user?.id || (hasStaged && sending)) {
      return;
    }

    setSendLaunchPulse((n) => n + 1);
    if (hasStaged) {
      setSending(true);
    }
    if (textToSend === undefined && !overrideStaged) {
      setInputMessage("");
      setStagedAttachments([]);
    }

    const clientTempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    liveAnimatedMsgIdsRef.current.add(clientTempId);
    const optimisticAttachments = toOptimisticAttachments(activeStaged);

    const optimisticMsg: ChatMessage = {
      id: clientTempId,
      conversation_id: activeConvId,
      sender_id: session.user.id,
      text,
      message_type: deriveMessageType(optimisticAttachments),
      attachments: optimisticAttachments,
      client_temp_id: clientTempId,
      status: "sending",
      created_at: new Date().toISOString(),
    };

    const convId = activeConvId;
    setThreadMessages(convId, (prev) => [...prev, optimisticMsg]);
    requestAnimationFrame(() => scrollToBottom("smooth"));

    try {
      let uploadedAttachments: ChatAttachment[] = [];
      if (hasStaged) {
        uploadedAttachments = await uploadStagedBatch(convId, activeStaged);
        retryPayloadMapRef.current.set(clientTempId, { uploaded: uploadedAttachments });
      }

      const res = await sendChatMessage(convId, session.user.id, text, {
        attachments: uploadedAttachments,
        clientTempId,
      });

      if (res.success && res.data) {
        retryPayloadMapRef.current.delete(clientTempId);
        const realMsg = res.data;
        setThreadMessages(convId, (prev) => {
          if (prev.some((m) => m.id === realMsg.id)) {
            return prev.filter((m) => m.id !== clientTempId);
          }
          return prev.map((m) =>
            m.id === clientTempId
              ? {
                  ...realMsg,
                  client_temp_id: realMsg.client_temp_id || clientTempId,
                  status: realMsg.delivered_at ? "delivered" : "sent",
                }
              : m
          );
        });
        const preview = formatMessagePreview(text, uploadedAttachments);
        updateThreadPreviewInStore(convId, preview, realMsg.created_at);
      } else {
        if (!retryPayloadMapRef.current.has(clientTempId) && hasStaged) {
          retryPayloadMapRef.current.set(clientTempId, { staged: activeStaged });
        }
        setThreadMessages(convId, (prev) =>
          prev.map((m) => (m.id === clientTempId ? { ...m, status: "failed" } : m))
        );
      }
    } catch (err) {
      console.error("Error sending message:", err);
      if (!retryPayloadMapRef.current.has(clientTempId) && hasStaged) {
        retryPayloadMapRef.current.set(clientTempId, { staged: activeStaged });
      }
      setThreadMessages(convId, (prev) =>
        prev.map((m) => (m.id === clientTempId ? { ...m, status: "failed" } : m))
      );
    } finally {
      if (hasStaged) {
        setSending(false);
      }
    }
  };

  const handleRetryMessage = async (failedMsg: ChatMessage) => {
    if (!activeConvId || !session?.user?.id) return;
    const convId = activeConvId;
    const tempKey = failedMsg.client_temp_id || failedMsg.id;
    const retryData = retryPayloadMapRef.current.get(tempKey);

    setThreadMessages(convId, (prev) =>
      prev.map((m) => (m.id === failedMsg.id ? { ...m, status: "sending" } : m))
    );

    try {
      let uploadedAttachments: ChatAttachment[] = retryData?.uploaded || [];
      if (uploadedAttachments.length === 0 && retryData?.staged && retryData.staged.length > 0) {
        uploadedAttachments = await uploadStagedBatch(convId, retryData.staged);
        retryPayloadMapRef.current.set(tempKey, { uploaded: uploadedAttachments });
      }

      const res = await sendChatMessage(convId, session.user.id, failedMsg.text, {
        attachments: uploadedAttachments,
        clientTempId: tempKey,
      });

      if (res.success && res.data) {
        retryPayloadMapRef.current.delete(tempKey);
        const realMsg = res.data;
        setThreadMessages(convId, (prev) => {
          if (prev.some((m) => m.id === realMsg.id)) {
            return prev.filter((m) => m.id !== failedMsg.id);
          }
          return prev.map((m) =>
            m.id === failedMsg.id
              ? { ...realMsg, status: realMsg.delivered_at ? "delivered" : "sent" }
              : m
          );
        });
        const preview = formatMessagePreview(failedMsg.text, uploadedAttachments);
        updateThreadPreviewInStore(convId, preview, realMsg.created_at);
      } else {
        setThreadMessages(convId, (prev) =>
          prev.map((m) => (m.id === failedMsg.id ? { ...m, status: "failed" } : m))
        );
      }
    } catch (err) {
      console.error("Error retrying message:", err);
      setThreadMessages(convId, (prev) =>
        prev.map((m) => (m.id === failedMsg.id ? { ...m, status: "failed" } : m))
      );
    }
  };

  const handleFilesSelected = async (files: FileList | File[]) => {
    const fileList = Array.from(files || []);
    if (fileList.length === 0) return;

    const remaining = CHAT_ATTACHMENT_LIMITS.MAX_ATTACHMENTS_PER_MESSAGE - stagedAttachments.length;
    if (remaining <= 0) {
      showMediaNotice(
        `Maximum ${CHAT_ATTACHMENT_LIMITS.MAX_ATTACHMENTS_PER_MESSAGE} attachments per message.`
      );
      return;
    }

    setProcessingMedia(true);
    try {
      const stagedBatch: StagedWebAttachment[] = [];
      for (const file of fileList.slice(0, remaining)) {
        try {
          if (file.type.startsWith("image/")) {
            stagedBatch.push(await compressWebImage(file));
          } else {
            stagedBatch.push(await stageWebDocument(file));
          }
        } catch (err: any) {
          showMediaNotice(err?.message || `Could not attach ${file.name}.`);
        }
      }
      if (stagedBatch.length > 0) {
        setStagedAttachments((prev) =>
          [...prev, ...stagedBatch].slice(0, CHAT_ATTACHMENT_LIMITS.MAX_ATTACHMENTS_PER_MESSAGE)
        );
      }
    } finally {
      setProcessingMedia(false);
    }
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLInputElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const imageFiles: File[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === "file" && item.type.startsWith("image/")) {
        const f = item.getAsFile();
        if (f) imageFiles.push(f);
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault();
      await handleFilesSelected(imageFiles);
    }
  };

  const handleStartVoiceRecording = async () => {
    if (isRecordingVoice || sending) return;
    setAttachMenuOpen(false);
    setRecordingDurationMs(0);
    setRecordingLevels([]);

    const recorder = new WebVoiceRecorder({
      onLevel: (level, durationMs) => {
        setRecordingDurationMs(durationMs);
        setRecordingLevels((prev) => [...prev.slice(-35), level]);
      },
      onMaxDurationReached: () => {
        handleSendVoiceRecording();
      },
    });

    try {
      await recorder.start();
      voiceRecorderRef.current = recorder;
      setIsRecordingVoice(true);
    } catch (err: any) {
      recorder.cancel();
      showMediaNotice(err?.message || "Microphone permission denied or unavailable.");
    }
  };

  const handleCancelVoiceRecording = () => {
    if (voiceRecorderRef.current) {
      voiceRecorderRef.current.cancel();
      voiceRecorderRef.current = null;
    }
    setIsRecordingVoice(false);
    setRecordingDurationMs(0);
    setRecordingLevels([]);
  };

  const handleSendVoiceRecording = async () => {
    const recorder = voiceRecorderRef.current;
    if (!recorder) return;
    voiceRecorderRef.current = null;
    setIsRecordingVoice(false);

    try {
      const voiceAttachment = await recorder.stop();
      await handleSendMessage("", [voiceAttachment]);
    } catch (err: any) {
      showMediaNotice(err?.message || "Failed to finalize voice note.");
    }
  };

  const activeConv = conversations.find((c) => c.id === activeConvId);

  // Counterpart profile (if current user is buyer, show owner; else show buyer)
  const isBuyer = activeConv?.buyer_id === session?.user?.id;
  const counterpart = isBuyer ? activeConv?.owner : activeConv?.buyer;
  const counterpartName = counterpart?.full_name || (isBuyer ? "Property Owner / Agent" : "Prospective Buyer");
  const counterpartAvatar =
    counterpart?.avatar_url ||
    `https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&q=80`;

  const filteredConversations = conversations.filter((conv) => {
    const title = conv.properties?.title || "";
    const otherName =
      conv.buyer_id === session?.user?.id
        ? conv.owner?.full_name || ""
        : conv.buyer?.full_name || "";
    const query = searchQuery.toLowerCase();
    return title.toLowerCase().includes(query) || otherName.toLowerCase().includes(query);
  });

  if (loadingConvs) {
    return (
      <div className="flex-1 flex items-center justify-center p-12">
        <div className="w-10 h-10 border-4 border-[#0D5C4B] dark:border-[#2EC4A0] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex-1 container mx-auto px-4 py-16 flex flex-col items-center justify-center max-w-md text-center">
        <div className="w-16 h-16 bg-[#EEF7F4] dark:bg-[#132A24] text-[#0D5C4B] dark:text-[#2EC4A0] rounded-2xl flex items-center justify-center mb-6 shadow-xs border border-[#CBE5DC] dark:border-[#1F4B3F]">
          <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-[#1C1917] dark:text-[#F5F4F0] mb-2">
          Direct Messaging Inbox
        </h2>
        <p className="text-[#57534E] dark:text-[#A8A29E] mb-6 text-sm">
          Sign in to communicate directly with verified advisors, owners, and property managers in real time.
        </p>
        <Link
          href="/login"
          className="w-full bg-[#0D5C4B] hover:bg-[#084235] dark:bg-[#2EC4A0] dark:hover:bg-[#22A686] text-white dark:text-[#0A221C] font-bold py-3 px-6 rounded-xl shadow-md transition-all text-center"
        >
          Sign In to Your Account
        </Link>
      </div>
    );
  }

  return (
    <div className="flex-1 container mx-auto px-4 py-4 md:py-8 max-w-6xl flex flex-col h-[calc(100vh-5rem)] md:h-[calc(100vh-6rem)]">
      <div className="mb-4">
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[#1C1917] dark:text-[#F5F4F0]">
          Messages
        </h1>
        <p className="text-xs md:text-sm text-[#57534E] dark:text-[#A8A29E] mt-0.5">
          Realtime 2-way chat with verified property owners, managers, and advisors.
        </p>
      </div>

      {/* Main Chat Container */}
      <div className="relative flex-1 bg-white dark:bg-[#181614] rounded-2xl border border-[#E7E5E0] dark:border-[#2E2B27] shadow-card overflow-hidden flex flex-col md:flex-row">
        
        {/* Left Side: Conversation List */}
        <div
          className={`w-full md:w-80 lg:w-96 border-r border-[#E7E5E0] dark:border-[#2E2B27] flex flex-col bg-[#FAF9F6] dark:bg-[#121110] absolute inset-0 md:static transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
            mobileChatOpen
              ? "-translate-x-[24%] md:translate-x-0 pointer-events-none md:pointer-events-auto"
              : "translate-x-0"
          }`}
        >
          <div
            aria-hidden="true"
            className={`md:hidden absolute inset-0 z-20 bg-black/25 pointer-events-none transition-opacity duration-300 ${
              mobileChatOpen ? "opacity-100" : "opacity-0"
            }`}
          />
          <div className="p-3.5 border-b border-[#E7E5E0] dark:border-[#2E2B27] bg-white dark:bg-[#181614]">
            <div className="relative">
              <input
                type="text"
                placeholder="Search conversations..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs md:text-sm bg-[#F4F2ED] dark:bg-[#22201D] text-[#1C1917] dark:text-[#F5F4F0] placeholder:text-[#78716C] dark:placeholder:text-[#A8A29E] rounded-xl border border-transparent focus:bg-white dark:focus:bg-[#181614] focus:border-[#0D5C4B] dark:focus:border-[#2EC4A0] outline-none transition-all"
              />
              <svg
                className="w-4 h-4 text-[#78716C] dark:text-[#A8A29E] absolute left-3 top-2.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#E7E5E0] dark:divide-[#2E2B27]">
            {filteredConversations.length === 0 ? (
              <div className="p-8 text-center text-[#78716C] dark:text-[#A8A29E] text-sm">
                {searchQuery ? "No conversations match your search." : "No conversation threads yet."}
                <div className="mt-4">
                  <Link
                    href="/search"
                    className="inline-block text-xs font-semibold text-[#0D5C4B] dark:text-[#2EC4A0] bg-[#EEF7F4] dark:bg-[#132A24] border border-[#CBE5DC] dark:border-[#1F4B3F] px-3 py-1.5 rounded-lg"
                  >
                    Browse Listings &amp; Inquire
                  </Link>
                </div>
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const isSelected = conv.id === activeConvId;
                const isCurrentBuyer = conv.buyer_id === session.user.id;
                const other = isCurrentBuyer ? conv.owner : conv.buyer;
                const name = other?.full_name || (isCurrentBuyer ? "Property Owner" : "Inquirer");
                const avatar =
                  other?.avatar_url ||
                  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&q=80";

                const propThumb = conv.properties?.property_media?.[0]?.url;

                return (
                  <button
                    key={conv.id}
                    onClick={() => {
                      setActiveConvId(conv.id);
                      setMobileChatOpen(true);
                    }}
                    className={`w-full p-4 text-left flex items-start gap-3 transition-[background-color,transform] duration-75 ease-out origin-center cursor-pointer ${
                      isSelected
                        ? "bg-[#EEF7F4] dark:bg-[#132A24] border-l-4 border-[#0D5C4B] dark:border-[#2EC4A0]"
                        : "hover:bg-[#F4F2ED] dark:hover:bg-[#22201D]"
                    }`}
                  >
                    <div className="relative flex-shrink-0">
                      <img
                        src={propThumb || avatar}
                        alt={name}
                        className="w-12 h-12 rounded-xl object-cover border border-[#E7E5E0] dark:border-[#2E2B27]"
                      />
                      <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-[#0D5C4B] dark:bg-[#2EC4A0] border-2 border-white dark:border-[#181614] rounded-full"></span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <h4 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F4F0] truncate">
                          {name}
                        </h4>
                        <span className="text-[11px] text-[#78716C] dark:text-[#A8A29E] whitespace-nowrap">
                          {formatInboxRelativeTime(conv.last_message_at)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#0D5C4B] dark:text-[#2EC4A0] font-semibold truncate mb-1">
                        {conv.properties?.title || "Property Inquiry"}
                      </p>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs text-[#57534E] dark:text-[#A8A29E] line-clamp-1 flex-1">
                          {stripWhatsAppFormatting(conv.last_message) || "Conversation started"}
                        </p>
                        {(unreadCounts[conv.id] || 0) > 0 && (
                          <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#0D5C4B] dark:bg-[#2EC4A0] text-white dark:text-[#0A221C] text-[10px] font-bold">
                            {unreadCounts[conv.id] > 99 ? "99+" : unreadCounts[conv.id]}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Side: Active Chat Window */}
        <div
          className={`flex-1 flex flex-col bg-white dark:bg-[#181614] absolute inset-0 z-10 md:static md:z-auto shadow-[-8px_0_24px_rgba(28,25,23,0.12)] md:shadow-none transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
            mobileChatOpen
              ? "translate-x-0"
              : "translate-x-full md:translate-x-0 pointer-events-none md:pointer-events-auto"
          }`}
          onDragEnter={(e) => {
            if (activeConv && e.dataTransfer?.types?.includes("Files")) {
              e.preventDefault();
              dragDepthRef.current += 1;
              setIsDraggingFiles(true);
            }
          }}
          onDragOver={(e) => {
            if (activeConv && e.dataTransfer?.types?.includes("Files")) {
              e.preventDefault();
            }
          }}
          onDragLeave={(e) => {
            if (activeConv) {
              e.preventDefault();
              dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
              if (dragDepthRef.current === 0) {
                setIsDraggingFiles(false);
              }
            }
          }}
          onDrop={async (e) => {
            if (activeConv) {
              e.preventDefault();
              dragDepthRef.current = 0;
              setIsDraggingFiles(false);
              if (e.dataTransfer?.files?.length) {
                await handleFilesSelected(e.dataTransfer.files);
              }
            }
          }}
        >
          {isDraggingFiles && activeConv && (
            <div className="absolute inset-0 z-30 bg-[#EEF7F4]/90 dark:bg-[#132A24]/90 backdrop-blur-[2px] border-2 border-dashed border-[#0D5C4B] dark:border-[#2EC4A0] rounded-r-2xl flex flex-col items-center justify-center pointer-events-none">
              <div className="w-14 h-14 rounded-2xl bg-white dark:bg-[#181614] text-[#0D5C4B] dark:text-[#2EC4A0] flex items-center justify-center mb-3 shadow-sm">
                <UploadCloud className="w-7 h-7" />
              </div>
              <p className="text-sm font-bold text-[#1C1917] dark:text-[#F5F4F0]">
                Drop photos or documents here
              </p>
              <p className="text-xs text-[#57534E] dark:text-[#A8A29E] mt-1">
                Photos (max 10 MB) · PDF, Word, Excel (max 15 MB)
              </p>
            </div>
          )}
          {activeConv ? (
            <>
              {/* Chat Header */}
              <div className="p-4 border-b border-[#E7E5E0] dark:border-[#2E2B27] flex items-center justify-between bg-white dark:bg-[#181614]">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setMobileChatOpen(false)}
                    className="md:hidden p-1.5 -ml-1 text-[#57534E] dark:text-[#A8A29E] hover:bg-[#F4F2ED] dark:hover:bg-[#22201D] rounded-lg"
                  >
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="m15 18-6-6 6-6" />
                    </svg>
                  </button>

                  <div className="relative">
                    <img
                      src={counterpartAvatar}
                      alt={counterpartName}
                      className="w-10 h-10 rounded-full object-cover border border-[#E7E5E0] dark:border-[#2E2B27]"
                    />
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-[#0D5C4B] dark:bg-[#2EC4A0] border-2 border-white dark:border-[#181614] rounded-full"></span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#F5F4F0] flex items-center gap-1.5">
                      {counterpartName}
                      <span className="text-[10px] font-semibold text-[#0D5C4B] dark:text-[#2EC4A0] bg-[#EEF7F4] dark:bg-[#132A24] px-2 py-0.5 rounded-full border border-[#CBE5DC] dark:border-[#1F4B3F]">
                        Online
                      </span>
                    </h3>
                    <p className="text-xs text-[#57534E] dark:text-[#A8A29E] truncate max-w-xs">
                      {activeConv.properties ? (
                        <Link
                          href={`/property/${activeConv.property_id}`}
                          className="text-[#0D5C4B] dark:text-[#2EC4A0] hover:underline font-medium"
                        >
                          {activeConv.properties.title}
                        </Link>
                      ) : (
                        "Property Chat"
                      )}
                    </p>
                  </div>
                </div>

                {activeConv.property_id && (
                  <Link
                    href={`/property/${activeConv.property_id}`}
                    className="text-xs font-semibold px-3 py-1.5 bg-[#F4F2ED] dark:bg-[#22201D] text-[#1C1917] dark:text-[#F5F4F0] hover:bg-[#E7E5E0] dark:hover:bg-[#2E2B27] border border-[#E7E5E0] dark:border-[#2E2B27] rounded-lg transition-colors flex items-center gap-1"
                  >
                    View Listing
                  </Link>
                )}
              </div>

              {/* Messages Feed */}
              <div
                ref={messagesFeedRef}
                onScroll={handleFeedScroll}
                className="flex-1 overflow-y-auto p-4 md:p-6 space-y-3.5 bg-[#FAF9F6] dark:bg-[#121110]"
              >
                {loadingEarlier && (
                  <div className="flex justify-center py-2">
                    <div className="w-5 h-5 border-2 border-[#0D5C4B] dark:border-[#2EC4A0] border-t-transparent rounded-full animate-spin"></div>
                  </div>
                )}
                <div className="text-center my-2">
                  <span className="text-[11px] bg-[#F4F2ED] dark:bg-[#22201D] text-[#57534E] dark:text-[#A8A29E] border border-[#E7E5E0] dark:border-[#2E2B27] px-3 py-1 rounded-full font-medium">
                    Verified real estate thread for {activeConv.properties?.title || "Property"}
                  </span>
                </div>

                {loadingColdMessages && messages.length === 0 ? (
                  <div className="flex justify-center p-8">
                    <div className="w-6 h-6 border-2 border-[#0D5C4B] dark:border-[#2EC4A0] border-t-transparent rounded-full animate-spin"></div>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="text-center py-12 text-[#78716C] dark:text-[#A8A29E] text-sm">
                    No messages in this conversation yet. Send a message below to start chatting!
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isUser = msg.sender_id === session.user.id;
                    const attachments = getMessageAttachments(msg);
                    const hasText = Boolean(msg.text && msg.text.trim().length > 0);
                    const animKey = msg.client_temp_id || msg.id;
                    const shouldAnimate =
                      Boolean(animKey && liveAnimatedMsgIdsRef.current.has(animKey)) ||
                      Boolean(msg.id && liveAnimatedMsgIdsRef.current.has(msg.id));

                    return (
                      <div
                        key={animKey}
                        className={`flex items-end gap-2 ${
                          isUser ? "justify-end" : "justify-start"
                        } ${
                          shouldAnimate
                            ? isUser
                              ? "animate-ios-msg-send"
                              : "animate-ios-msg-receive"
                            : ""
                        }`}
                      >
                        {!isUser && (
                          <img
                            src={counterpartAvatar}
                            alt={counterpartName}
                            className="w-7 h-7 rounded-full object-cover mb-1 flex-shrink-0"
                          />
                        )}
                        <div
                          className={`max-w-xs sm:max-w-md px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                            isUser
                              ? "bg-[#0D5C4B] dark:bg-[#2EC4A0] text-white dark:text-[#0A221C] rounded-br-none shadow-sm"
                              : "bg-white dark:bg-[#181614] text-[#1C1917] dark:text-[#F5F4F0] border border-[#E7E5E0] dark:border-[#2E2B27] rounded-bl-none shadow-xs"
                          }`}
                        >
                          {attachments.length > 0 && (
                            <ChatMediaBubble
                              attachments={attachments}
                              signedUrls={signedUrls}
                              isOutgoing={isUser}
                              caption={hasText ? msg.text : undefined}
                              activeAudioId={activeAudioId}
                              onActivateAudio={setActiveAudioId}
                              onOpenLightbox={(images, initialIndex) =>
                                setLightboxState({ isOpen: true, images, initialIndex })
                              }
                              onPreviewPdf={(url, fileName) =>
                                setPdfPreviewState({ isOpen: true, url, fileName })
                              }
                            />
                          )}
                          {hasText && (
                            <p
                              className={`whitespace-pre-wrap break-words ${
                                attachments.length > 0 ? "mt-2" : ""
                              }`}
                            >
                              {renderWebFormattedText(msg.text, isUser)}
                            </p>
                          )}
                          <div className="flex items-center justify-end gap-1 mt-1">
                            <span
                              className={`text-[10px] ${
                                isUser
                                  ? "text-white/80 dark:text-[#0A221C]/75"
                                  : "text-[#78716C] dark:text-[#A8A29E]"
                              }`}
                            >
                              {formatTime12h(msg.created_at)}
                            </span>
                            {isUser && (
                              <MessageStatusTicks
                                status={msg.status}
                                deliveredAt={msg.delivered_at}
                                isRead={msg.is_read}
                                onRetry={() => handleRetryMessage(msg)}
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Quick Suggestion Chips */}
              <div className="px-4 py-2 bg-white dark:bg-[#181614] border-t border-[#E7E5E0] dark:border-[#2E2B27] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <span className="text-[11px] text-[#78716C] dark:text-[#A8A29E] whitespace-nowrap mr-1 font-medium">
                  Suggestions:
                </span>
                {QUICK_REPLIES.map((reply, i) => (
                  <button
                    key={i}
                    onClick={() => handleSendMessage(reply)}
                    disabled={sending}
                    className="text-[11px] font-medium bg-[#F4F2ED] dark:bg-[#22201D] hover:bg-[#E7E5E0] dark:hover:bg-[#2E2B27] text-[#1C1917] dark:text-[#F5F4F0] px-2.5 py-1 rounded-full whitespace-nowrap transition-colors cursor-pointer"
                  >
                    {reply}
                  </button>
                ))}
              </div>

              {/* Media Validation Notice */}
              {mediaNotice && (
                <div className="px-4 py-2 bg-[#FAF5EC] dark:bg-[#282117] border-t border-[#E9D9BF] dark:border-[#473923] text-xs text-[#855D2B] dark:text-[#D6B074] flex items-center justify-between">
                  <span>{mediaNotice}</span>
                  <button
                    type="button"
                    onClick={() => setMediaNotice(null)}
                    className="hover:opacity-75 ml-2 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Staged Attachments Preview Tray */}
              {stagedAttachments.length > 0 && (
                <div className="px-4 py-2.5 bg-[#FAF9F6] dark:bg-[#22201D] border-t border-[#E7E5E0] dark:border-[#2E2B27]">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-semibold text-[#0D5C4B] dark:text-[#2EC4A0]">
                      {stagedAttachments.length} / {CHAT_ATTACHMENT_LIMITS.MAX_ATTACHMENTS_PER_MESSAGE} attached
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                    {stagedAttachments.map((item) =>
                      item.type === "IMAGE" ? (
                        <div key={item.localId} className="relative flex-shrink-0">
                          <img
                            src={item.thumbnailLocalUrl || item.localUrl}
                            alt={item.fileName}
                            className="w-16 h-16 rounded-xl object-cover border border-[#E7E5E0] dark:border-[#2E2B27] bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              revokeStagedWebAttachmentUrls([item]);
                              setStagedAttachments((prev) =>
                                prev.filter((x) => x.localId !== item.localId)
                              );
                            }}
                            className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#1C1917] text-white flex items-center justify-center shadow cursor-pointer"
                            title="Remove"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <div
                          key={item.localId}
                          className="flex items-center gap-2 bg-white dark:bg-[#181614] border border-[#E7E5E0] dark:border-[#2E2B27] rounded-xl px-2.5 py-2 max-w-[200px] flex-shrink-0"
                        >
                          <FileText className="w-4 h-4 text-[#0D5C4B] dark:text-[#2EC4A0] flex-shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F4F0] truncate">
                              {item.fileName}
                            </p>
                            <p className="text-[10px] text-[#78716C] dark:text-[#A8A29E]">
                              {formatFileSize(item.sizeBytes)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              revokeStagedWebAttachmentUrls([item]);
                              setStagedAttachments((prev) =>
                                prev.filter((x) => x.localId !== item.localId)
                              );
                            }}
                            className="text-[#78716C] hover:text-[#1C1917] dark:hover:text-[#F5F4F0] cursor-pointer"
                            title="Remove"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}

              {/* Input Box or Voice Note Recorder */}
              <div className="p-3 md:p-4 border-t border-[#E7E5E0] dark:border-[#2E2B27] bg-white dark:bg-[#181614] relative">
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                  multiple
                  className="hidden"
                  onChange={async (e) => {
                    if (e.target.files?.length) {
                      await handleFilesSelected(e.target.files);
                    }
                    e.target.value = "";
                  }}
                />
                <input
                  ref={docInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  multiple
                  className="hidden"
                  onChange={async (e) => {
                    if (e.target.files?.length) {
                      await handleFilesSelected(e.target.files);
                    }
                    e.target.value = "";
                  }}
                />

                {isRecordingVoice ? (
                  <WebVoiceRecorderBar
                    durationMs={recordingDurationMs}
                    levels={recordingLevels}
                    onCancel={handleCancelVoiceRecording}
                    onSend={handleSendVoiceRecording}
                    sending={sending}
                  />
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendMessage();
                    }}
                    className="flex items-center gap-2"
                  >
                    <div className="relative flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => setAttachMenuOpen((o) => !o)}
                        disabled={processingMedia || sending}
                        title="Attach photo or document"
                        className="w-10 h-10 rounded-xl bg-[#F4F2ED] dark:bg-[#22201D] hover:bg-[#E7E5E0] dark:hover:bg-[#2E2B27] text-[#57534E] dark:text-[#A8A29E] flex items-center justify-center transition-colors disabled:opacity-40 cursor-pointer"
                      >
                        {processingMedia ? (
                          <div className="w-4 h-4 border-2 border-[#0D5C4B] dark:border-[#2EC4A0] border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <Plus className="w-5 h-5" />
                        )}
                      </button>

                      {attachMenuOpen && (
                        <div className="absolute bottom-12 left-0 z-40 w-56 bg-white dark:bg-[#181614] rounded-2xl shadow-xl border border-[#E7E5E0] dark:border-[#2E2B27] p-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setAttachMenuOpen(false);
                              imageInputRef.current?.click();
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2.5 text-left text-xs font-semibold text-[#1C1917] dark:text-[#F5F4F0] hover:bg-[#F4F2ED] dark:hover:bg-[#22201D] rounded-xl transition-colors cursor-pointer"
                          >
                            <span className="w-7 h-7 rounded-lg bg-[#EEF7F4] dark:bg-[#132A24] text-[#0D5C4B] dark:text-[#2EC4A0] flex items-center justify-center">
                              <ImageIcon className="w-4 h-4" />
                            </span>
                            <div>
                              <p>Photos &amp; Images</p>
                              <p className="text-[10px] font-normal text-[#78716C] dark:text-[#A8A29E]">
                                Up to 5 · max 10 MB
                              </p>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAttachMenuOpen(false);
                              docInputRef.current?.click();
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2.5 text-left text-xs font-semibold text-[#1C1917] dark:text-[#F5F4F0] hover:bg-[#F4F2ED] dark:hover:bg-[#22201D] rounded-xl transition-colors cursor-pointer"
                          >
                            <span className="w-7 h-7 rounded-lg bg-[#FAF5EC] dark:bg-[#282117] text-[#855D2B] dark:text-[#D6B074] flex items-center justify-center">
                              <FileText className="w-4 h-4" />
                            </span>
                            <div>
                              <p>PDF &amp; Office Docs</p>
                              <p className="text-[10px] font-normal text-[#78716C] dark:text-[#A8A29E]">
                                PDF, DOC, XLS · max 15 MB
                              </p>
                            </div>
                          </button>
                        </div>
                      )}
                    </div>

                    <input
                      type="text"
                      value={inputMessage}
                      onChange={(e) => setInputMessage(e.target.value)}
                      onPaste={handlePaste}
                      placeholder="Type a message or paste an image..."
                      className="flex-1 px-4 py-2.5 bg-[#FAF9F6] dark:bg-[#22201D] border border-[#E7E5E0] dark:border-[#2E2B27] text-[#1C1917] dark:text-[#F5F4F0] placeholder:text-[#78716C] dark:placeholder:text-[#A8A29E] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0D5C4B]/20 dark:focus:ring-[#2EC4A0]/20 focus:border-[#0D5C4B] dark:focus:border-[#2EC4A0] transition-all"
                    />

                    {!inputMessage.trim() && stagedAttachments.length === 0 ? (
                      <button
                        type="button"
                        onClick={handleStartVoiceRecording}
                        disabled={sending || processingMedia}
                        title="Record voice note"
                        className="w-10 h-10 rounded-xl bg-[#EEF7F4] dark:bg-[#132A24] hover:opacity-85 text-[#0D5C4B] dark:text-[#2EC4A0] border border-[#CBE5DC] dark:border-[#1F4B3F] flex items-center justify-center transition-colors flex-shrink-0 disabled:opacity-40 cursor-pointer"
                      >
                        <Mic className="w-5 h-5" />
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={sending && stagedAttachments.length > 0}
                        aria-label="Send message"
                        className="w-10 h-10 rounded-full bg-[#0D5C4B] hover:bg-[#084235] dark:bg-[#2EC4A0] dark:hover:bg-[#22A686] active:scale-90 disabled:opacity-40 text-white dark:text-[#0A221C] transition-transform duration-150 shadow-sm flex items-center justify-center flex-shrink-0 overflow-hidden cursor-pointer"
                      >
                        <span
                          key={sendLaunchPulse}
                          className={`inline-flex items-center justify-center ${
                            sendLaunchPulse > 0 ? "animate-ios-send-arrow" : ""
                          }`}
                        >
                          <ArrowUp className="w-5 h-5" strokeWidth={2.4} />
                        </span>
                      </button>
                    )}
                  </form>
                )}
              </div>

              <ChatImageLightbox
                isOpen={lightboxState.isOpen}
                images={lightboxState.images}
                initialIndex={lightboxState.initialIndex}
                onClose={() => setLightboxState((prev) => ({ ...prev, isOpen: false }))}
              />

              <ChatPdfPreviewModal
                isOpen={pdfPreviewState.isOpen}
                url={pdfPreviewState.url}
                fileName={pdfPreviewState.fileName}
                onClose={() => setPdfPreviewState({ isOpen: false, url: null, fileName: "" })}
              />
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[#78716C] dark:text-[#A8A29E]">
              <svg className="w-12 h-12 opacity-50 mb-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              <h3 className="text-base font-semibold text-[#1C1917] dark:text-[#F5F4F0] mb-1">
                Select a Conversation
              </h3>
              <p className="text-xs text-[#57534E] dark:text-[#A8A29E] max-w-sm">
                Choose a conversation from the list to view real-time messages, or browse properties to start a new inquiry.
              </p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center p-12">
          <div className="w-10 h-10 border-4 border-[#0D5C4B] dark:border-[#2EC4A0] border-t-transparent rounded-full animate-spin"></div>
        </div>
      }
    >
      <MessagesContent />
    </Suspense>
  );
}
