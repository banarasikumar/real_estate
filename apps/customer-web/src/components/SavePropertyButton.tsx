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
      } bg-white/90 dark:bg-[#151E22]/90 border-[#E4DDD2] dark:border-[#2A393F] text-[#161A1B] dark:text-[#F2F6F7] hover:bg-[#F1ECE4] dark:hover:bg-[#1D292E] shadow-xs`}
    >
      <Heart
        className={`w-4 h-4 transition-colors ${
          isSaved
            ? "fill-[#CA452E] text-[#CA452E] dark:fill-[#E86A54] dark:text-[#E86A54]"
            : "text-[#3E484B] dark:text-[#97A8AE]"
        }`}
      />
      {!compact && <span>{isSaved ? "Saved" : "Save"}</span>}
    </button>
  );
}
