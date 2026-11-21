"use client";

import React, { useState, useEffect, useRef, Suspense, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Plus,
  Image as ImageIcon,
  FileText,
  Mic,
  X,
  UploadCloud,
} from "lucide-react";
import {
  useAuth,
  getUserConversations,
  getConversationMessages,
  sendChatMessage,
  subscribeToConversationMessages,
  subscribeToUserConversations,
  markMessagesAsDelivered,
  markConversationMessagesAsRead,
  uploadChatAttachment,
  getSignedChatAttachmentUrls,
  deleteChatAttachment,
  getMessageAttachments,
  deriveMessageType,
  formatMessagePreview,
  collectChatAttachmentPaths,
  CHAT_ATTACHMENT_LIMITS,
  formatFileSize,
  Conversation,
  ChatMessage,
  ChatAttachment,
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

function MessagesContent() {
  const { session, user } = useAuth();
  const searchParams = useSearchParams();
  const targetConvId = searchParams.get("conversationId");

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(targetConvId);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState("");
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Rich media chat state
  const [stagedAttachments, setStagedAttachments] = useState<StagedWebAttachment[]>([]);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [processingMedia, setProcessingMedia] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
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

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const voiceRecorderRef = useRef<WebVoiceRecorder | null>(null);
  const dragDepthRef = useRef(0);
  const retryPayloadMapRef = useRef<
    Map<string, { staged?: StagedWebAttachment[]; uploaded?: ChatAttachment[] }>
  >(new Map());

  const hydrateSignedUrls = useCallback(async (msgs: ChatMessage[]) => {
    const paths = collectChatAttachmentPaths(msgs);
    if (paths.length === 0) return;
    const map = await getSignedChatAttachmentUrls(paths);
    if (Object.keys(map).length > 0) {
      setSignedUrls((prev) => ({ ...prev, ...map }));
    }
  }, []);

  const showMediaNotice = useCallback((msg: string) => {
    setMediaNotice(msg);
    setTimeout(() => {
      setMediaNotice((curr) => (curr === msg ? null : curr));
    }, 4000);
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Load conversations
  const loadConversations = useCallback(async () => {
    if (!session?.user?.id) return;
    try {
      const convs = await getUserConversations(session.user.id);
      setConversations(convs);

      // If activeConvId is not set, pick the first or the target from URL
      if (targetConvId && convs.some((c) => c.id === targetConvId)) {
        setActiveConvId(targetConvId);
        setMobileChatOpen(true);
      } else if (!activeConvId && convs.length > 0) {
        setActiveConvId(convs[0].id);
      }
    } catch (err) {
      console.error("Error loading conversations:", err);
    } finally {
      setLoadingConvs(false);
    }
  }, [session?.user?.id, targetConvId, activeConvId]);

  useEffect(() => {
    if (session?.user?.id) {
      loadConversations();
      // Subscribe to conversation updates (new threads or new last_message)
      const unsub = subscribeToUserConversations(session.user.id, () => {
        loadConversations();
      });
      return () => unsub();
    } else {
      setLoadingConvs(false);
    }
  }, [session?.user?.id, loadConversations]);

  // Load messages whenever active conversation changes
  useEffect(() => {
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

    if (!activeConvId) {
      setMessages([]);
      return;
    }

    let isMounted = true;
    setLoadingMessages(true);

    if (session?.user?.id) {
      markMessagesAsDelivered(activeConvId, session.user.id).catch(console.error);
      markConversationMessagesAsRead(activeConvId, session.user.id).catch(console.error);
    }

    getConversationMessages(activeConvId)
      .then((msgs) => {
        if (isMounted) {
          const unique = Array.from(new Map((msgs || []).map((m) => [m.id, m])).values());
          setMessages(
            unique.map((m) => ({
              ...m,
              status: m.status || (m.delivered_at ? "delivered" : "sent"),
            }))
          );
          setLoadingMessages(false);
          hydrateSignedUrls(unique).catch(console.error);
          setTimeout(scrollToBottom, 100);
        }
      })
      .catch((err) => {
        console.error("Failed to load messages:", err);
        if (isMounted) setLoadingMessages(false);
      });

    // Realtime subscription for incoming and updated messages
    const unsubscribe = subscribeToConversationMessages(
      activeConvId,
      (newMsg) => {
        if (isMounted) {
          if (getMessageAttachments(newMsg).length > 0) {
            hydrateSignedUrls([newMsg]).catch(console.error);
          }

          setMessages((prev) => {
            if (prev.some((m) => m.id === newMsg.id)) return prev;

            // Match pending optimistic message
            const optIdx = prev.findIndex(
              (m) =>
                (Boolean(
                  m.client_temp_id &&
                    newMsg.client_temp_id &&
                    m.client_temp_id === newMsg.client_temp_id
                )) ||
                ((m.id.startsWith("temp-") || m.id.startsWith("temp_")) &&
                  m.sender_id === newMsg.sender_id &&
                  m.text === newMsg.text &&
                  getMessageAttachments(m).length === getMessageAttachments(newMsg).length)
            );
            if (optIdx !== -1) {
              const updated = [...prev];
              updated[optIdx] = { ...newMsg, status: newMsg.delivered_at ? "delivered" : "sent" };
              return updated;
            }

            return [...prev, { ...newMsg, status: newMsg.delivered_at ? "delivered" : "sent" }];
          });

          // If new incoming message from counterpart, mark as delivered & read
          if (session?.user?.id && newMsg.sender_id !== session.user.id) {
            markMessagesAsDelivered(activeConvId, session.user.id).catch(console.error);
            markConversationMessagesAsRead(activeConvId, session.user.id).catch(console.error);
          }

          setTimeout(scrollToBottom, 50);
        }
      },
      (updatedMsg) => {
        if (isMounted) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === updatedMsg.id
                ? {
                    ...m,
                    ...updatedMsg,
                    status: updatedMsg.delivered_at ? "delivered" : m.status || "sent",
                  }
                : m
            )
          );
        }
      }
    );

    return () => {
      isMounted = false;
      unsubscribe();
      if (voiceRecorderRef.current) {
        voiceRecorderRef.current.cancel();
        voiceRecorderRef.current = null;
      }
    };
  }, [activeConvId, session?.user?.id, hydrateSignedUrls]);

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
    const text = (textToSend !== undefined ? textToSend : inputMessage).trim();
    if ((!text && activeStaged.length === 0) || !activeConvId || !session?.user?.id || sending) {
      return;
    }

    setSending(true);
    if (textToSend === undefined && !overrideStaged) {
      setInputMessage("");
      setStagedAttachments([]);
    }

    const clientTempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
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

    setMessages((prev) => [...prev, optimisticMsg]);
    setTimeout(scrollToBottom, 50);

    try {
      let uploadedAttachments: ChatAttachment[] = [];
      if (activeStaged.length > 0) {
        uploadedAttachments = await uploadStagedBatch(activeConvId, activeStaged);
        retryPayloadMapRef.current.set(clientTempId, { uploaded: uploadedAttachments });
      }

      const res = await sendChatMessage(activeConvId, session.user.id, text, {
        attachments: uploadedAttachments,
        clientTempId,
      });

      if (res.success && res.data) {
        retryPayloadMapRef.current.delete(clientTempId);
        const realMsg = res.data;
        if (getMessageAttachments(realMsg).length > 0) {
          hydrateSignedUrls([realMsg]).catch(console.error);
        }
        setMessages((prev) => {
          if (prev.some((m) => m.id === realMsg.id)) {
            return prev.filter((m) => m.id !== clientTempId);
          }
          return prev.map((m) =>
            m.id === clientTempId
              ? {
                  ...realMsg,
                  status: realMsg.delivered_at ? "delivered" : "sent",
                }
              : m
          );
        });
        const preview = formatMessagePreview(text, uploadedAttachments);
        setConversations((prev) =>
          prev.map((c) =>
            c.id === activeConvId
              ? { ...c, last_message: preview, last_message_at: new Date().toISOString() }
              : c
          )
        );
      } else {
        if (!retryPayloadMapRef.current.has(clientTempId) && activeStaged.length > 0) {
          retryPayloadMapRef.current.set(clientTempId, { staged: activeStaged });
        }
        setMessages((prev) =>
          prev.map((m) => (m.id === clientTempId ? { ...m, status: "failed" } : m))
        );
      }
    } catch (err) {
      console.error("Error sending message:", err);
      if (!retryPayloadMapRef.current.has(clientTempId) && activeStaged.length > 0) {
        retryPayloadMapRef.current.set(clientTempId, { staged: activeStaged });
      }
      setMessages((prev) =>
        prev.map((m) => (m.id === clientTempId ? { ...m, status: "failed" } : m))
      );
    } finally {
      setSending(false);
    }
  };

  const handleRetryMessage = async (failedMsg: ChatMessage) => {
    if (!activeConvId || !session?.user?.id) return;
    const tempKey = failedMsg.client_temp_id || failedMsg.id;
    const retryData = retryPayloadMapRef.current.get(tempKey);

    setMessages((prev) =>
      prev.map((m) => (m.id === failedMsg.id ? { ...m, status: "sending" } : m))
    );

    try {
      let uploadedAttachments: ChatAttachment[] = retryData?.uploaded || [];
      if (uploadedAttachments.length === 0 && retryData?.staged && retryData.staged.length > 0) {
        uploadedAttachments = await uploadStagedBatch(activeConvId, retryData.staged);
        retryPayloadMapRef.current.set(tempKey, { uploaded: uploadedAttachments });
      }

      const res = await sendChatMessage(activeConvId, session.user.id, failedMsg.text, {
        attachments: uploadedAttachments,
        clientTempId: tempKey,
      });

      if (res.success && res.data) {
        retryPayloadMapRef.current.delete(tempKey);
        const realMsg = res.data;
        if (getMessageAttachments(realMsg).length > 0) {
          hydrateSignedUrls([realMsg]).catch(console.error);
        }
        setMessages((prev) => {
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
        setConversations((prev) =>
          prev.map((c) =>
            c.id === activeConvId
              ? { ...c, last_message: preview, last_message_at: new Date().toISOString() }
              : c
          )
        );
      } else {
        setMessages((prev) =>
          prev.map((m) => (m.id === failedMsg.id ? { ...m, status: "failed" } : m))
        );
      }
    } catch (err) {
      console.error("Error retrying message:", err);
      setMessages((prev) =>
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
        <div className="w-10 h-10 border-4 border-rose-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex-1 container mx-auto px-4 py-16 flex flex-col items-center justify-center max-w-md text-center">
        <div className="w-16 h-16 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center mb-6 shadow-sm">
          <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-slate-900 mb-2">Direct Messaging Inbox</h2>
        <p className="text-slate-500 mb-6 text-sm">
          Sign in to communicate directly with verified agents, sellers, and property managers in real time.
        </p>
        <Link
          href="/login"
          className="w-full bg-rose-600 hover:bg-rose-700 text-white font-semibold py-3 px-6 rounded-xl shadow-md transition-all text-center"
        >
          Sign In to Your Account
        </Link>
      </div>
    );
  }

  return (
    <div className="flex-1 container mx-auto px-4 py-4 md:py-8 max-w-6xl flex flex-col h-[calc(100vh-5rem)] md:h-[calc(100vh-6rem)]">
      <div className="mb-4">
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
          Messages
        </h1>
        <p className="text-xs md:text-sm text-slate-500 mt-0.5">
          Realtime 2-way chat with verified property owners, managers, and concierge advisors.
        </p>
      </div>

      {/* Main Chat Container */}
      <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col md:flex-row">
        
        {/* Left Side: Conversation List */}
        <div
          className={`w-full md:w-80 lg:w-96 border-r border-slate-200 flex flex-col bg-slate-50/50 ${
            mobileChatOpen ? "hidden md:flex" : "flex"
          }`}
        >
          <div className="p-3.5 border-b border-slate-200 bg-white">
            <div className="relative">
              <input
                type="text"
                placeholder="Search conversations..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs md:text-sm bg-slate-100 rounded-xl border border-transparent focus:bg-white focus:border-slate-300 outline-none transition-all"
              />
              <svg
                className="w-4 h-4 text-slate-400 absolute left-3 top-2.5"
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

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {filteredConversations.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-sm">
                {searchQuery ? "No conversations match your search." : "No conversation threads yet."}
                <div className="mt-4">
                  <Link
                    href="/search"
                    className="inline-block text-xs font-semibold text-rose-600 hover:text-rose-700 bg-rose-50 px-3 py-1.5 rounded-lg"
                  >
                    Browse Listings & Inquire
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
                    className={`w-full p-4 text-left flex items-start gap-3 transition-colors ${
                      isSelected
                        ? "bg-rose-50/60 border-l-4 border-rose-600"
                        : "hover:bg-slate-100/70"
                    }`}
                  >
                    <div className="relative flex-shrink-0">
                      <img
                        src={propThumb || avatar}
                        alt={name}
                        className="w-12 h-12 rounded-xl object-cover border border-slate-200"
                      />
                      <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-emerald-500 border-2 border-white rounded-full"></span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <h4 className="text-sm font-semibold text-slate-900 truncate">
                          {name}
                        </h4>
                        <span className="text-[11px] text-slate-400 whitespace-nowrap">
                          {conv.last_message_at
                            ? new Date(conv.last_message_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                            : ""}
                        </span>
                      </div>
                      <p className="text-[11px] text-rose-600 font-medium truncate mb-1">
                        {conv.properties?.title || "Property Inquiry"}
                      </p>
                      <p className="text-xs text-slate-500 line-clamp-1">
                        {conv.last_message || "Conversation started"}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Side: Active Chat Window */}
        <div
          className={`flex-1 flex flex-col bg-white relative ${
            !mobileChatOpen ? "hidden md:flex" : "flex"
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
            <div className="absolute inset-0 z-30 bg-rose-50/90 backdrop-blur-[2px] border-2 border-dashed border-rose-500 rounded-r-2xl flex flex-col items-center justify-center pointer-events-none">
              <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mb-3 shadow-sm">
                <UploadCloud className="w-7 h-7" />
              </div>
              <p className="text-sm font-bold text-slate-900">Drop photos or documents here</p>
              <p className="text-xs text-slate-500 mt-1">
                Photos (max 10 MB) · PDF, Word, Excel (max 15 MB)
              </p>
            </div>
          )}
          {activeConv ? (
            <>
              {/* Chat Header */}
              <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-white">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setMobileChatOpen(false)}
                    className="md:hidden p-1.5 -ml-1 text-slate-600 hover:bg-slate-100 rounded-lg"
                  >
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="m15 18-6-6 6-6" />
                    </svg>
                  </button>

                  <div className="relative">
                    <img
                      src={counterpartAvatar}
                      alt={counterpartName}
                      className="w-10 h-10 rounded-full object-cover border border-slate-200"
                    />
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full"></span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      {counterpartName}
                      <span className="text-[10px] font-normal text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-full border border-emerald-200">
                        Online
                      </span>
                    </h3>
                    <p className="text-xs text-slate-500 truncate max-w-xs">
                      {activeConv.properties ? (
                        <Link
                          href={`/property/${activeConv.property_id}`}
                          className="text-rose-600 hover:underline font-medium"
                        >
                          {activeConv.properties.title}
                        </Link>
                      ) : (
                        "Property Chat"
                      )}
                    </p>
                  </div>
                </div>

                {/* View Listing Button */}
                {activeConv.property_id && (
                  <Link
                    href={`/property/${activeConv.property_id}`}
                    className="text-xs font-semibold px-3 py-1.5 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1"
                  >
                    View Listing
                  </Link>
                )}
              </div>

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-3.5 bg-slate-50/40">
                <div className="text-center my-2">
                  <span className="text-[11px] bg-slate-200/70 text-slate-600 px-3 py-1 rounded-full font-medium">
                    Verified real estate thread for {activeConv.properties?.title || "Property"}
                  </span>
                </div>

                {loadingMessages ? (
                  <div className="flex justify-center p-8">
                    <div className="w-6 h-6 border-2 border-rose-600 border-t-transparent rounded-full animate-spin"></div>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="text-center py-12 text-slate-400 text-sm">
                    No messages in this conversation yet. Send a message below to start chatting!
                  </div>
                ) : (
                  messages.map((msg, idx) => {
                    const isUser = msg.sender_id === session.user.id;
                    const attachments = getMessageAttachments(msg);
                    const hasText = Boolean(msg.text && msg.text.trim().length > 0);

                    return (
                      <div
                        key={`${msg.id || 'msg'}-${idx}`}
                        className={`flex items-end gap-2 ${
                          isUser ? "justify-end" : "justify-start"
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
                              ? "bg-rose-600 text-white rounded-br-none shadow-sm"
                              : "bg-white text-slate-800 border border-slate-200 rounded-bl-none shadow-xs"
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
                              {msg.text}
                            </p>
                          )}
                          <div className="flex items-center justify-end gap-1 mt-1">
                            <span
                              className={`text-[10px] ${
                                isUser ? "text-rose-200" : "text-slate-400"
                              }`}
                            >
                              {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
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
              <div className="px-4 py-2 bg-white border-t border-slate-100 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <span className="text-[11px] text-slate-400 whitespace-nowrap mr-1 font-medium">
                  Suggestions:
                </span>
                {QUICK_REPLIES.map((reply, i) => (
                  <button
                    key={i}
                    onClick={() => handleSendMessage(reply)}
                    disabled={sending}
                    className="text-[11px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 py-1 rounded-full whitespace-nowrap transition-colors"
                  >
                    {reply}
                  </button>
                ))}
              </div>

              {/* Media Validation Notice */}
              {mediaNotice && (
                <div className="px-4 py-2 bg-amber-50 border-t border-amber-200 text-xs text-amber-800 flex items-center justify-between">
                  <span>{mediaNotice}</span>
                  <button
                    type="button"
                    onClick={() => setMediaNotice(null)}
                    className="text-amber-600 hover:text-amber-900 ml-2"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Staged Attachments Preview Tray */}
              {stagedAttachments.length > 0 && (
                <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-semibold text-rose-600">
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
                            className="w-16 h-16 rounded-xl object-cover border border-slate-200 bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              revokeStagedWebAttachmentUrls([item]);
                              setStagedAttachments((prev) =>
                                prev.filter((x) => x.localId !== item.localId)
                              );
                            }}
                            className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center shadow"
                            title="Remove"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <div
                          key={item.localId}
                          className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-2.5 py-2 max-w-[200px] flex-shrink-0"
                        >
                          <FileText className="w-4 h-4 text-rose-600 flex-shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-800 truncate">
                              {item.fileName}
                            </p>
                            <p className="text-[10px] text-slate-400">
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
                            className="text-slate-400 hover:text-slate-700"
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
              <div className="p-3 md:p-4 border-t border-slate-200 bg-white relative">
                {/* Hidden File Inputs */}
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
                    {/* Attachment Menu Trigger */}
                    <div className="relative flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => setAttachMenuOpen((o) => !o)}
                        disabled={processingMedia || sending}
                        title="Attach photo or document"
                        className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors disabled:opacity-40"
                      >
                        {processingMedia ? (
                          <div className="w-4 h-4 border-2 border-rose-600 border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <Plus className="w-5 h-5" />
                        )}
                      </button>

                      {attachMenuOpen && (
                        <div className="absolute bottom-12 left-0 z-40 w-56 bg-white rounded-2xl shadow-xl border border-slate-200 p-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setAttachMenuOpen(false);
                              imageInputRef.current?.click();
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-xl transition-colors"
                          >
                            <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                              <ImageIcon className="w-4 h-4" />
                            </span>
                            <div>
                              <p>Photos &amp; Images</p>
                              <p className="text-[10px] font-normal text-slate-400">Up to 5 · max 10 MB</p>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAttachMenuOpen(false);
                              docInputRef.current?.click();
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-xl transition-colors"
                          >
                            <span className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                              <FileText className="w-4 h-4" />
                            </span>
                            <div>
                              <p>PDF &amp; Office Docs</p>
                              <p className="text-[10px] font-normal text-slate-400">PDF, DOC, XLS · max 15 MB</p>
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
                      className="flex-1 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 focus:bg-white transition-all"
                    />

                    {!inputMessage.trim() && stagedAttachments.length === 0 ? (
                      <button
                        type="button"
                        onClick={handleStartVoiceRecording}
                        disabled={sending || processingMedia}
                        title="Record voice note"
                        className="w-10 h-10 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 flex items-center justify-center transition-colors flex-shrink-0 disabled:opacity-40"
                      >
                        <Mic className="w-5 h-5" />
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={sending}
                        className="bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white p-2.5 rounded-xl transition-all shadow-sm flex items-center justify-center flex-shrink-0"
                      >
                        <svg className="w-5 h-5 rotate-90" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <line x1="22" y1="2" x2="11" y2="13" />
                          <polygon points="22 2 15 22 11 13 2 9 22 2" />
                        </svg>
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
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
              <svg className="w-12 h-12 text-slate-300 mb-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              <h3 className="text-base font-semibold text-slate-700 mb-1">Select a Conversation</h3>
              <p className="text-xs text-slate-500 max-w-sm">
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
    <Suspense fallback={
      <div className="flex-1 flex items-center justify-center p-12">
        <div className="w-10 h-10 border-4 border-rose-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    }>
      <MessagesContent />
    </Suspense>
  );
}
