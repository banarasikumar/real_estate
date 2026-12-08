"use client";

import React, { useState } from "react";
import Link from "next/link";
import { createEnquiry, getOrCreateConversation, useAuth } from "@repo/api";

interface EnquiryFormProps {
  propertyId: string;
  ownerId?: string;
}

export default function EnquiryForm({ propertyId, ownerId }: EnquiryFormProps) {
  const { session } = useAuth();
  const [name, setName] = useState(session?.user?.user_metadata?.full_name || "");
  const [email, setEmail] = useState(session?.user?.email || "");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [createdConvId, setCreatedConvId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(false);

    const fullMessage = `Name: ${name}\nEmail: ${email}\nPhone: ${phone}\nMessage: ${message}`;

    try {
      // 1. Submit enquiry with user_id and ownerId
      const res = await createEnquiry(propertyId, fullMessage, session?.user?.id || null, ownerId);
      
      // 2. If user is authenticated and ownerId is present, create or link conversation
      if (session?.user?.id && ownerId) {
        try {
          const convRes = await getOrCreateConversation(
            propertyId,
            session.user.id,
            ownerId,
            message.trim() || fullMessage
          );
          if (convRes.success && convRes.data?.id) {
            setCreatedConvId(convRes.data.id);
          }
        } catch (convErr) {
          console.warn("Could not auto-create conversation thread:", convErr);
        }
      }

      if (res.success || createdConvId) {
        setSuccess(true);
        setMessage("");
      } else {
        setError(res.error?.message || "Failed to send enquiry. Please try again.");
      }
    } catch (err) {
      setError("An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white dark:bg-[#181614] p-6 rounded-2xl shadow-card border border-[#E7E5E0] dark:border-[#2E2B27] sticky top-8">
      <h3 className="text-xl font-bold text-[#1C1917] dark:text-[#F5F4F0] mb-2">
        Interested in this property?
      </h3>
      <p className="text-[#57534E] dark:text-[#A8A29E] mb-6 text-sm">
        Contact the advisor directly to request floor plans, RERA docs, or a private viewing.
      </p>

      {success && (
        <div className="mb-6 p-4 bg-[#EEF7F4] dark:bg-[#132A24] border border-[#CBE5DC] dark:border-[#1F4B3F] text-[#0D5C4B] dark:text-[#2EC4A0] rounded-xl space-y-2">
          <p className="font-semibold text-sm">Your enquiry has been sent successfully!</p>
          {createdConvId ? (
            <div className="pt-1">
              <Link
                href={`/messages?conversationId=${createdConvId}`}
                className="inline-flex items-center gap-1.5 text-xs font-bold bg-[#0D5C4B] hover:bg-[#084235] dark:bg-[#2EC4A0] dark:hover:bg-[#22A686] text-white dark:text-[#0A221C] px-3 py-2 rounded-lg transition-colors shadow-xs"
              >
                Open Live Chat with Seller &rarr;
              </Link>
            </div>
          ) : session ? (
            <div className="pt-1">
              <Link
                href="/messages"
                className="inline-flex items-center gap-1.5 text-xs font-bold bg-[#0D5C4B] hover:bg-[#084235] dark:bg-[#2EC4A0] dark:hover:bg-[#22A686] text-white dark:text-[#0A221C] px-3 py-2 rounded-lg transition-colors shadow-xs"
              >
                View Messages Inbox &rarr;
              </Link>
            </div>
          ) : (
            <p className="text-xs text-[#0D5C4B] dark:text-[#2EC4A0]">
              <Link href="/login" className="underline font-semibold">
                Sign in
              </Link>{" "}
              to continue this conversation via live real-time messaging.
            </p>
          )}
        </div>
      )}

      {error && (
        <div className="mb-4 p-4 bg-red-50 dark:bg-red-950/40 text-[#C53030] dark:text-[#F87171] rounded-xl text-sm border border-red-200 dark:border-red-900/50">
          {error}
        </div>
      )}

      <form className="space-y-4" onSubmit={handleSubmit}>
        <div>
          <label className="block text-sm font-semibold text-[#1C1917] dark:text-[#F5F4F0] mb-1">
            Your Name
          </label>
          <input
            type="text"
            placeholder="Aarav Mehta"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="w-full px-4 py-3 rounded-xl bg-[#FAF9F6] dark:bg-[#22201D] border border-[#E7E5E0] dark:border-[#2E2B27] text-[#1C1917] dark:text-[#F5F4F0] placeholder:text-[#78716C] dark:placeholder:text-[#A8A29E] focus:ring-2 focus:ring-[#0D5C4B]/25 dark:focus:ring-[#2EC4A0]/25 focus:border-[#0D5C4B] dark:focus:border-[#2EC4A0] outline-none transition-all"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-[#1C1917] dark:text-[#F5F4F0] mb-1">
            Email Address
          </label>
          <input
            type="email"
            placeholder="aarav@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full px-4 py-3 rounded-xl bg-[#FAF9F6] dark:bg-[#22201D] border border-[#E7E5E0] dark:border-[#2E2B27] text-[#1C1917] dark:text-[#F5F4F0] placeholder:text-[#78716C] dark:placeholder:text-[#A8A29E] focus:ring-2 focus:ring-[#0D5C4B]/25 dark:focus:ring-[#2EC4A0]/25 focus:border-[#0D5C4B] dark:focus:border-[#2EC4A0] outline-none transition-all"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-[#1C1917] dark:text-[#F5F4F0] mb-1">
            Phone Number
          </label>
          <input
            type="tel"
            placeholder="+91 98765 43210"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
            className="w-full px-4 py-3 rounded-xl bg-[#FAF9F6] dark:bg-[#22201D] border border-[#E7E5E0] dark:border-[#2E2B27] text-[#1C1917] dark:text-[#F5F4F0] placeholder:text-[#78716C] dark:placeholder:text-[#A8A29E] focus:ring-2 focus:ring-[#0D5C4B]/25 dark:focus:ring-[#2EC4A0]/25 focus:border-[#0D5C4B] dark:focus:border-[#2EC4A0] outline-none transition-all"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-[#1C1917] dark:text-[#F5F4F0] mb-1">
            Message
          </label>
          <textarea
            rows={4}
            placeholder="I am interested in this residence and would like to schedule a private viewing..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
            className="w-full px-4 py-3 rounded-xl bg-[#FAF9F6] dark:bg-[#22201D] border border-[#E7E5E0] dark:border-[#2E2B27] text-[#1C1917] dark:text-[#F5F4F0] placeholder:text-[#78716C] dark:placeholder:text-[#A8A29E] focus:ring-2 focus:ring-[#0D5C4B]/25 dark:focus:ring-[#2EC4A0]/25 focus:border-[#0D5C4B] dark:focus:border-[#2EC4A0] outline-none transition-all resize-none"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-[#0D5C4B] hover:bg-[#084235] dark:bg-[#2EC4A0] dark:hover:bg-[#22A686] text-white dark:text-[#0A221C] font-bold py-4 rounded-xl shadow-md hover:shadow-lg transition-all disabled:opacity-50 cursor-pointer"
        >
          {loading ? "Sending..." : "Send Enquiry & Start Chat"}
        </button>
      </form>
    </div>
  );
}
