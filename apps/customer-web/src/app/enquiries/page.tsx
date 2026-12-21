"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth, getUserEnquiries, getOrCreateConversation } from "@repo/api";
import { MessageSquare, Check, MapPin } from "lucide-react";
import SafeImage from "../../components/SafeImage";

interface EnquiryItem {
  id: string;
  property_id: string;
  owner_id?: string | null;
  message: string;
  status: string;
  created_at: string;
  properties?: {
    id?: string;
    owner_id?: string | null;
    title?: string;
    address?: string;
    price?: number | string;
    property_media?: { url: string }[];
  } | null;
}

const MOCK_FALLBACK_ENQUIRIES: EnquiryItem[] = [
  {
    id: "enq-1",
    property_id: "1",
    message:
      "Hi, I am interested in this Sea-Deck Residence in Worli. Is it available for immediate possession?",
    status: "RESPONDED",
    created_at: new Date(Date.now() - 3600 * 1000 * 4).toISOString(),
    properties: {
      title: "Modern Sky-Deck Residence in Worli Sea Face",
      address: "Dr. Annie Besant Road, Worli, Mumbai",
      price: "₹3.85 Cr",
      property_media: [
        { url: "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800&q=80" },
      ],
    },
  },
  {
    id: "enq-2",
    property_id: "2",
    message: "Could you share society maintenance charges and covered parking details for this villa?",
    status: "READ",
    created_at: new Date(Date.now() - 3600 * 1000 * 28).toISOString(),
    properties: {
      title: "Imperial Courtyard Villa in Whitefield",
      address: "Palm Meadows Lane, Whitefield, Bengaluru",
      price: "₹4.20 Cr",
      property_media: [
        { url: "https://images.unsplash.com/photo-1613490908836-e05e54d6d654?w=800&q=80" },
      ],
    },
  },
  {
    id: "enq-3",
    property_id: "3",
    message: "I would like to schedule an in-person tour this Saturday at 11 AM.",
    status: "NEW",
    created_at: new Date(Date.now() - 3600 * 1000 * 50).toISOString(),
    properties: {
      title: "Golf Course Road Designer Suite",
      address: "DLF Phase 5, Gurugram, Delhi NCR",
      price: "₹1.65 L/mo",
      property_media: [
        { url: "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800&q=80" },
      ],
    },
  },
];

const STEP_LABELS = ["Submitted", "Viewed", "Confirmed", "Completed"] as const;

function getStepIndex(status: string): number {
  const s = (status || "").toUpperCase();
  if (s === "CLOSED" || s.includes("COMPLET")) return 3;
  if (s === "RESPONDED" || s.includes("TOUR") || s.includes("CONFIRM")) return 2;
  if (s === "READ" || s.includes("REVIEW")) return 1;
  return 0;
}

export default function EnquiriesPage() {
  const { session } = useAuth();
  const router = useRouter();
  const [enquiries, setEnquiries] = useState<EnquiryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("ALL");
  const [openingChatId, setOpeningChatId] = useState<string | null>(null);

  useEffect(() => {
    const fetchEnquiries = async () => {
      const lookupKey = session?.user?.email || session?.user?.id;
      if (!lookupKey) {
        setLoading(false);
        return;
      }

      try {
        const res = await getUserEnquiries(lookupKey);
        if (res && res.success && res.data && res.data.length > 0) {
          setEnquiries(res.data);
        } else {
          setEnquiries(MOCK_FALLBACK_ENQUIRIES);
        }
      } catch (err) {
        console.error("Failed to load enquiries:", err);
        setEnquiries(MOCK_FALLBACK_ENQUIRIES);
      } finally {
        setLoading(false);
      }
    };

    fetchEnquiries();
  }, [session]);

  const handleOpenChat = async (enq: EnquiryItem) => {
    const ownerId = enq.owner_id || enq.properties?.owner_id;
    if (!session?.user?.id || !ownerId || !enq.property_id) {
      router.push("/messages");
      return;
    }
    setOpeningChatId(enq.id);
    try {
      const res = await getOrCreateConversation(
        enq.property_id,
        session.user.id,
        ownerId,
        parseMessageSnippet(enq.message)
      );
      if (res?.success && res?.data?.id) {
        router.push(`/messages?conversationId=${res.data.id}`);
        return;
      }
      router.push("/messages");
    } catch {
      router.push("/messages");
    } finally {
      setOpeningChatId(null);
    }
  };

  const getStatusBadge = (status: string) => {
    const step = getStepIndex(status);
    if (step === 2) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#EBF5F0] dark:bg-[#122B22] text-[#1F6B52] dark:text-[#3AC494] border border-[#BFE0D2] dark:border-[#215240]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#1F6B52] dark:bg-[#3AC494] animate-pulse" />
          Confirmed
        </span>
      );
    }
    if (step === 1) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#FAF2E6] dark:bg-[#272015] text-[#946526] dark:text-[#D9A760] border border-[#E7D4B6] dark:border-[#4A3B22]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#946526] dark:bg-[#D9A760]" />
          Viewed by Host
        </span>
      );
    }
    if (step === 3) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#F1ECE4] dark:bg-[#1D292E] text-[#3E484B] dark:text-[#97A8AE] border border-[#E4DDD2] dark:border-[#2A393F]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#5E6668]" />
          Completed
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#E7F4F5] dark:bg-[#112D32] text-[#0D6E7A] dark:text-[#38BAC8] border border-[#B5DCE0] dark:border-[#1F4E56]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#0D6E7A] dark:bg-[#38BAC8]" />
        Submitted
      </span>
    );
  };

  const parseMessageSnippet = (rawMessage: string) => {
    if (!rawMessage) return "No message content.";
    const match = rawMessage.match(/Message:\s*([\s\S]+)/i);
    if (match && match[1]) return match[1].trim();
    return rawMessage.trim();
  };

  const formatDate = (isoString: string) => {
    try {
      return new Date(isoString).toLocaleDateString("en-IN", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      return "Recent";
    }
  };

  if (loading) {
    return (
      <div className="flex-1 container mx-auto px-4 py-12 max-w-5xl">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-[#E4DDD2] dark:bg-[#2A393F] rounded w-1/4 mb-2" />
          <div className="h-4 bg-[#E4DDD2] dark:bg-[#2A393F] rounded w-1/3 mb-8" />
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-36 bg-[#E4DDD2] dark:bg-[#2A393F] rounded-2xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex-1 container mx-auto px-4 py-16 flex flex-col items-center justify-center max-w-md text-center">
        <div className="w-16 h-16 bg-[#E7F4F5] dark:bg-[#112D32] text-[#0D6E7A] dark:text-[#38BAC8] rounded-2xl flex items-center justify-center mb-6 shadow-xs border border-[#B5DCE0] dark:border-[#1F4E56]">
          <svg
            className="w-8 h-8"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect width="16" height="20" x="4" y="2" rx="2" />
            <path d="M8 6h8" />
            <path d="M8 10h8" />
            <path d="M8 14h6" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-[#161A1B] dark:text-[#F2F6F7] mb-2">
          Track Your Enquiries
        </h2>
        <p className="text-[#3E484B] dark:text-[#97A8AE] mb-6 text-sm">
          Sign in to monitor advisor responses, viewing confirmations, and direct chats.
        </p>
        <Link
          href="/login"
          className="w-full bg-[#0D6E7A] hover:bg-[#09555F] dark:bg-[#38BAC8] dark:hover:bg-[#289CA9] text-white dark:text-[#0B1618] font-bold py-3 px-6 rounded-xl shadow-md transition-all text-center"
        >
          Sign In to Your Account
        </Link>
      </div>
    );
  }

  const filteredEnquiries = enquiries.filter((item) => {
    if (filter === "ALL") return true;
    const step = getStepIndex(item.status);
    if (filter === "SENT") return step === 0;
    if (filter === "REVIEWING") return step === 1;
    if (filter === "TOUR") return step === 2 || step === 3;
    return true;
  });

  return (
    <div className="flex-1 container mx-auto px-4 py-8 md:py-12 max-w-5xl">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-[#946526] dark:text-[#D9A760]">
            Activity Tracker
          </span>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[#161A1B] dark:text-[#F2F6F7] mt-1">
            Property Enquiries &amp; Tours
          </h1>
          <p className="text-sm text-[#3E484B] dark:text-[#97A8AE] mt-1">
            Follow each request from submission to confirmed viewing.
          </p>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {[
            { key: "ALL", label: "All Enquiries" },
            { key: "TOUR", label: "Confirmed" },
            { key: "REVIEWING", label: "Viewed" },
            { key: "SENT", label: "Submitted" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                filter === tab.key
                  ? "bg-[#0D6E7A] dark:bg-[#38BAC8] text-white dark:text-[#0B1618] shadow-xs"
                  : "bg-white dark:bg-[#151E22] text-[#3E484B] dark:text-[#97A8AE] border border-[#E4DDD2] dark:border-[#2A393F] hover:bg-[#F1ECE4] dark:hover:bg-[#1D292E]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filteredEnquiries.length === 0 ? (
        <div className="bg-white dark:bg-[#151E22] rounded-3xl border border-[#E4DDD2] dark:border-[#2A393F] p-12 text-center shadow-card">
          <div className="w-14 h-14 bg-[#F1ECE4] dark:bg-[#1D292E] text-[#5E6668] dark:text-[#97A8AE] rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect width="16" height="20" x="4" y="2" rx="2" />
              <path d="M8 6h8" />
              <path d="M8 10h8" />
            </svg>
          </div>
          <h3 className="text-lg font-bold text-[#161A1B] dark:text-[#F2F6F7] mb-1">
            No enquiries found
          </h3>
          <p className="text-[#3E484B] dark:text-[#97A8AE] text-sm mb-6 max-w-sm mx-auto">
            You haven&apos;t submitted any enquiries matching this filter yet.
          </p>
          <Link
            href="/search"
            className="inline-flex items-center justify-center px-5 py-2.5 bg-[#0D6E7A] hover:bg-[#09555F] dark:bg-[#38BAC8] dark:hover:bg-[#289CA9] text-white dark:text-[#0B1618] text-sm font-bold rounded-xl transition-colors shadow-sm"
          >
            Browse Properties
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredEnquiries.map((enq) => {
            const propertyImage =
              enq.properties?.property_media?.[0]?.url ||
              "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=400&q=80";
            const propertyTitle = enq.properties?.title || "Residential Property";
            const propertyAddress = enq.properties?.address || "Prime Residential Corridor";
            const propertyPrice = enq.properties?.price;
            const currentStep = getStepIndex(enq.status);

            return (
              <div
                key={enq.id}
                className="bg-white dark:bg-[#151E22] rounded-3xl border border-[#E4DDD2] dark:border-[#2A393F] p-4 md:p-6 shadow-card hover:shadow-floating transition-shadow flex flex-col md:flex-row gap-5"
              >
                <div className="relative w-full md:w-52 h-40 md:h-auto rounded-2xl overflow-hidden flex-shrink-0 bg-[#F1ECE4] dark:bg-[#1D292E]">
                  <SafeImage
                    src={propertyImage}
                    alt={propertyTitle}
                    className="w-full h-full object-cover"
                  />
                  {propertyPrice && (
                    <span className="absolute bottom-2.5 left-2.5 bg-[#161A1B]/85 backdrop-blur-sm text-white text-xs font-bold px-2.5 py-1 rounded-lg tabular-nums">
                      {typeof propertyPrice === "number"
                        ? `₹${propertyPrice.toLocaleString("en-IN")}`
                        : propertyPrice}
                    </span>
                  )}
                </div>

                <div className="flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                      <div>
                        <Link
                          href={`/property/${enq.property_id}`}
                          className="text-base md:text-lg font-bold text-[#161A1B] dark:text-[#F2F6F7] hover:text-[#0D6E7A] dark:hover:text-[#38BAC8] transition-colors line-clamp-1"
                        >
                          {propertyTitle}
                        </Link>
                        <p className="text-xs text-[#3E484B] dark:text-[#97A8AE] flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3.5 h-3.5 text-[#5E6668] flex-shrink-0" />
                          <span className="truncate">{propertyAddress}</span>
                        </p>
                      </div>
                      <div>{getStatusBadge(enq.status)}</div>
                    </div>

                    {/* 4-Step Enquiry Status Stepper */}
                    <div className="mt-4 mb-3 px-1">
                      <div className="grid grid-cols-4 gap-2">
                        {STEP_LABELS.map((label, idx) => {
                          const done = idx <= currentStep;
                          return (
                            <div key={label} className="flex flex-col gap-1.5">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0 ${
                                    done
                                      ? "bg-[#0D6E7A] dark:bg-[#38BAC8] text-white dark:text-[#0B1618]"
                                      : "bg-[#F1ECE4] dark:bg-[#1D292E] text-[#5E6668] border border-[#E4DDD2] dark:border-[#2A393F]"
                                  }`}
                                >
                                  {done ? <Check className="w-2.5 h-2.5" /> : idx + 1}
                                </span>
                                <span
                                  className={`h-0.5 flex-1 rounded-full ${
                                    idx < currentStep
                                      ? "bg-[#0D6E7A] dark:bg-[#38BAC8]"
                                      : "bg-[#E4DDD2] dark:bg-[#2A393F]"
                                  }`}
                                />
                              </div>
                              <span
                                className={`text-[10px] font-semibold ${
                                  done
                                    ? "text-[#161A1B] dark:text-[#F2F6F7]"
                                    : "text-[#5E6668] dark:text-[#97A8AE]"
                                }`}
                              >
                                {label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Message Snippet */}
                    <div className="bg-[#FAF7F2] dark:bg-[#1D292E] border border-[#E4DDD2] dark:border-[#2A393F] rounded-xl p-3 mt-2">
                      <p className="text-[11px] text-[#5E6668] dark:text-[#97A8AE] font-semibold mb-1">
                        Your Enquiry Note:
                      </p>
                      <p className="text-sm text-[#161A1B] dark:text-[#F2F6F7] leading-relaxed italic line-clamp-2">
                        &ldquo;{parseMessageSnippet(enq.message)}&rdquo;
                      </p>
                    </div>
                  </div>

                  {/* Footer Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4 mt-4 border-t border-[#E4DDD2] dark:border-[#2A393F] text-xs">
                    <span className="text-[#5E6668] dark:text-[#97A8AE]">
                      Submitted on {formatDate(enq.created_at)}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleOpenChat(enq)}
                        disabled={openingChatId === enq.id}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0D6E7A] hover:bg-[#09555F] dark:bg-[#38BAC8] dark:hover:bg-[#289CA9] text-white dark:text-[#0B1618] font-bold transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{openingChatId === enq.id ? "Opening..." : "Open Chat"}</span>
                      </button>
                      <Link
                        href={`/property/${enq.property_id}`}
                        className="font-bold text-[#0D6E7A] dark:text-[#38BAC8] hover:underline"
                      >
                        View Listing &rarr;
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
