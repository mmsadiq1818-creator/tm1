"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Users, Crown } from "lucide-react";
import { cn } from "@/lib/utils";

interface JoinedUser {
  id: string;
  name: string;
  avatar?: string;
  joinedAt: string;
}

/**
 * Shows the list of users who joined a match.
 * Used in both user-facing match cards and admin dashboard.
 */
export function JoinedUsersList({
  users,
  maxSlots,
  currentUserId,
  variant = "compact",
}: {
  users: JoinedUser[];
  maxSlots: number;
  currentUserId?: string;
  variant?: "compact" | "full";
}) {
  if (!users || users.length === 0) {
    if (variant === "full") {
      return (
        <div className="rounded-lg border border-dashed border-token bg-overlay/30 p-3 text-center">
          <Users className="mx-auto h-5 w-5 text-text-3" />
          <p className="mt-1 text-xs text-text-3">No players joined yet</p>
          <p className="text-[10px] text-text-3">Be the first to join!</p>
        </div>
      );
    }
    return null;
  }

  const sorted = [...users].sort(
    (a, b) => new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime(),
  );

  if (variant === "compact") {
    return (
      <div className="rounded-lg border border-token bg-overlay/40 p-2">
        <div className="flex items-center gap-1.5 mb-1.5">
          <Users className="h-3 w-3 text-text-2" />
          <p className="text-[10px] font-bold uppercase tracking-wide text-text-2">
            Players ({users.length}/{maxSlots})
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          {sorted.slice(0, 10).map((user, idx) => (
            <div
              key={user.id}
              className={cn(
                "flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold",
                user.id === currentUserId
                  ? "bg-brand/15 text-brand"
                  : "bg-overlay text-text-2",
              )}
              title={`${user.name} • joined ${new Date(user.joinedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`}
            >
              {idx === 0 && <Crown className="h-2 w-2 text-gold" />}
              <span>{user.avatar || user.name.charAt(0)}</span>
              <span className="hidden sm:inline">{user.name.length > 10 ? user.name.substring(0, 8) + "…" : user.name}</span>
              {user.id === currentUserId && <span className="text-[8px]">(You)</span>}
            </div>
          ))}
          {sorted.length > 10 && (
            <div className="flex items-center rounded-md bg-overlay px-1.5 py-0.5 text-[10px] font-semibold text-text-3">
              +{sorted.length - 10} more
            </div>
          )}
        </div>
      </div>
    );
  }

  // Full variant — detailed list
  return (
    <div className="rounded-lg border border-token bg-overlay/40 overflow-hidden">
      <div className="flex items-center gap-1.5 border-b border-token bg-overlay/50 px-2 py-1.5">
        <Users className="h-3 w-3 text-text-2" />
        <p className="text-[10px] font-bold uppercase tracking-wide text-text-2">
          Joined Players ({users.length}/{maxSlots})
        </p>
      </div>
      <div className="max-h-40 overflow-y-auto">
        <AnimatePresence>
          {sorted.map((user, idx) => (
            <motion.div
              key={user.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className={cn(
                "flex items-center gap-2 border-b border-token/50 px-2 py-1.5 last:border-b-0",
                user.id === currentUserId && "bg-brand/10",
              )}
            >
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-brand/15 text-[10px] font-bold text-brand">
                {user.avatar || user.name.charAt(0)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="truncate text-xs font-semibold text-text-1">
                  {user.name}
                  {user.id === currentUserId && <span className="ml-1 text-[9px] text-brand">(You)</span>}
                </p>
                <p className="text-[9px] text-text-3">
                  Joined {new Date(user.joinedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>
              {idx === 0 && <Crown className="h-3 w-3 text-gold" />}
              <span className="font-mono text-[10px] text-text-3">#{idx + 1}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
