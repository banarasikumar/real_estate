"use client";

import React, { useEffect, useState } from "react";
import { getAllProfiles, updateUserRole, useAuth, getUserProfile } from "@repo/api";
import { Users, Shield, UserCheck, Search, Sparkles, Check, AlertCircle } from "lucide-react";

export default function UsersAdminPage() {
  const { session } = useAuth();
  const [profiles, setProfiles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ msg: string; type: "success" | "error" } | null>(null);
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);

  const fetchUsers = async () => {
    setLoading(true);
    const data = await getAllProfiles();
    setProfiles(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchUsers();
    if (session?.user?.id) {
      getUserProfile(session.user.id).then((p) => {
        if (p) setCurrentUserRole(p.role);
      });
    }
  }, [session?.user?.id]);

  const handleRoleChange = async (userId: string, newRole: any) => {
    setUpdatingId(userId);
    setFeedback(null);
    try {
      const result = await updateUserRole(userId, newRole);
      if (result.success) {
        setProfiles((prev) =>
          prev.map((p) => (p.id === userId ? { ...p, role: newRole } : p))
        );
        setFeedback({ msg: "User role updated successfully!", type: "success" });
      } else {
        throw result.error || new Error("Failed to update role");
      }
    } catch (err: any) {
      setFeedback({ msg: err?.message || "Failed to update role", type: "error" });
    } finally {
      setUpdatingId(null);
    }
  };

  const isSuperAdmin = currentUserRole === "SUPER_ADMIN";

  const filteredProfiles = profiles.filter((p) => {
    const q = searchQuery.toLowerCase();
    const name = (p.full_name || "").toLowerCase();
    const role = (p.role || "").toLowerCase();
    const id = (p.id || "").toLowerCase();
    return name.includes(q) || role.includes(q) || id.includes(q);
  });

  const getRoleBadge = (role: string) => {
    switch (role) {
      case "SUPER_ADMIN":
        return "bg-[#FBF4E8] text-[#B5813C] border-[#EDD9BC]";
      case "ADMIN":
        return "bg-[#FFF0F3] text-[#D61F4C] border-[#F7C6D2]";
      case "OWNER":
        return "bg-[#1B1618] text-[#FDF9FA] border-[#3A2F35]";
      default:
        return "bg-[#F5EFEA] text-[#6D6266] border-[#EAE2DA]";
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#D61F4C] uppercase tracking-wider mb-1">
            <Shield className="w-4 h-4" />
            <span>Role-Based Access Control</span>
          </div>
          <h2 className="text-2xl font-black text-[#1B1618] tracking-tight">
            User & Admin Management
          </h2>
          <p className="text-sm text-[#6D6266] mt-0.5">
            View registered platform accounts and manage administrative privileges.
          </p>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3.5 top-3 w-4 h-4 text-[#83777C]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name or role..."
            className="w-full bg-[#FFFFFF] border border-[#EAE2DA] rounded-xl pl-10 pr-4 py-2 text-sm text-[#1B1618] placeholder:text-[#B0A4A9] outline-none focus:border-[#D61F4C] focus:ring-2 focus:ring-[#D61F4C]/20 shadow-xs"
          />
        </div>
      </div>

      {/* Feedback banner */}
      {feedback && (
        <div
          className={`p-4 rounded-xl flex items-center gap-2.5 text-xs font-semibold ${
            feedback.type === "success"
              ? "bg-[#EDF7F3] text-[#1A6B54] border border-[#C5E5D9]"
              : "bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]"
          }`}
        >
          {feedback.type === "success" ? (
            <Check className="w-4 h-4 text-[#1A6B54]" />
          ) : (
            <AlertCircle className="w-4 h-4 text-[#B91C1C]" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* Table Card */}
      <div className="bg-[#FFFFFF] rounded-2xl border border-[#EAE2DA] shadow-xs overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center p-16">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#D61F4C]" />
          </div>
        ) : filteredProfiles.length === 0 ? (
          <div className="text-center p-12 text-[#83777C] text-sm">
            No users found matching your search.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F5EFEA] text-[#6D6266] text-xs uppercase tracking-wider border-b border-[#EAE2DA]">
                  <th className="py-4 px-6 font-semibold">User</th>
                  <th className="py-4 px-6 font-semibold">Role</th>
                  <th className="py-4 px-6 font-semibold">User ID</th>
                  <th className="py-4 px-6 font-semibold">Registered</th>
                  <th className="py-4 px-6 font-semibold text-right">Role Assignment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE2DA]/60 text-sm">
                {filteredProfiles.map((user) => {
                  const isCurrentUser = session?.user?.id === user.id;
                  const isBusy = updatingId === user.id;

                  return (
                    <tr key={user.id} className="hover:bg-[#FDFBF7] transition-colors">
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#F5EFEA] border border-[#EAE2DA] flex items-center justify-center font-bold text-[#1B1618] text-xs">
                            {user.full_name ? user.full_name.charAt(0).toUpperCase() : "U"}
                          </div>
                          <div>
                            <p className="font-bold text-[#1B1618] flex items-center gap-1.5">
                              <span>{user.full_name || "Unnamed Account"}</span>
                              {isCurrentUser && (
                                <span className="text-[10px] bg-[#FFF0F3] text-[#D61F4C] border border-[#F7C6D2] px-1.5 py-0.5 rounded font-bold">
                                  You
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-[#83777C] font-mono">
                              {user.phone_number || "No phone recorded"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-6">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border ${getRoleBadge(
                            user.role
                          )}`}
                        >
                          {user.role}
                        </span>
                      </td>

                      <td className="py-4 px-6 font-mono text-xs text-[#83777C]">
                        {user.id.substring(0, 8)}...
                      </td>

                      <td className="py-4 px-6 text-xs text-[#6D6266]">
                        {new Date(user.created_at).toLocaleDateString()}
                      </td>

                      <td className="py-4 px-6 text-right">
                        {isSuperAdmin && !isCurrentUser ? (
                          <div className="flex items-center justify-end gap-2">
                            <select
                              value={user.role}
                              disabled={isBusy}
                              onChange={(e) => handleRoleChange(user.id, e.target.value)}
                              className="text-xs font-semibold bg-[#FFFFFF] border border-[#EAE2DA] rounded-lg px-2.5 py-1.5 text-[#1B1618] outline-none focus:border-[#D61F4C] cursor-pointer shadow-xs disabled:opacity-50"
                            >
                              <option value="USER">USER</option>
                              <option value="OWNER">OWNER</option>
                              <option value="ADMIN">ADMIN</option>
                              <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                            </select>
                          </div>
                        ) : (
                          <span className="text-xs text-[#83777C] italic">
                            {isCurrentUser ? "Self (Cannot modify)" : "Super Admin only"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
