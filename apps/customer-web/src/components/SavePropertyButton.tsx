"use client";

import React, { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { useAuth, checkIfSaved, toggleSavedProperty } from "@repo/api";
import { useRouter } from "next/navigation";

interface SavePropertyButtonProps {
  propertyId: string;
  compact?: boolean;
}

export default function SavePropertyButton({ propertyId, compact = false }: SavePropertyButtonProps) {
  const { session } = useAuth();
  const [isSaved, setIsSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const fetchStatus = async () => {
      if (session?.user?.id) {
        const saved = await checkIfSaved(session.user.id, propertyId);
        setIsSaved(saved);
      }
      setLoading(false);
    };
    fetchStatus();
  }, [session, propertyId]);

  const handleToggle = async () => {
    if (!session) {
      router.push("/login");
      return;
    }

    // Optimistic update
    setIsSaved(!isSaved);

    const result = await toggleSavedProperty(session.user.id, propertyId);
    if (!result.success) {
      setIsSaved(result.isSaved);
    }
  };

  if (loading && !session) return null;

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={isSaved ? "Remove from saved properties" : "Save property"}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold border transition-all cursor-pointer backdrop-blur-md active:scale-95 ${
        compact ? "p-2.5" : "px-4 py-2 text-sm"
      } bg-white/90 dark:bg-[#181614]/90 border-[#E7E5E0] dark:border-[#2E2B27] text-[#1C1917] dark:text-[#F5F4F0] hover:bg-[#F4F2ED] dark:hover:bg-[#22201D] shadow-xs`}
    >
      <Heart
        className={`w-4 h-4 transition-colors ${
          isSaved
            ? "fill-[#E11D48] text-[#E11D48] dark:fill-[#F43F5E] dark:text-[#F43F5E]"
            : "text-[#57534E] dark:text-[#A8A29E]"
        }`}
      />
      {!compact && <span>{isSaved ? "Saved" : "Save"}</span>}
    </button>
  );
}
