"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Users, Activity } from "lucide-react";
import { useLiveActivity, useSocket } from "@/lib/useSocket";
import { relativeTime } from "@/lib/utils";

export function LiveActivityFeed() {
  const activities = useLiveActivity(8);
  const { isConnected, onlineCount } = useSocket();

  return (
    <div className="rounded-2xl border border-token bg-raised p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-brand" />
          <h3 className="text-sm font-bold text-text-1">Live Activity</h3>
          <span className="flex items-center gap-1 rounded-md bg-green-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-green-400">
            <span className="relative flex h-1.5 w-1.5">
              {isConnected && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-500 opacity-75"></span>
              )}
              <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${isConnected ? "bg-green-500" : "bg-text-3"}`}></span>
            </span>
            {isConnected ? "Live" : "Connecting"}
          </span>
        </div>
        {onlineCount > 0 && (
          <span className="flex items-center gap-1 text-[11px] text-text-3">
            <Users className="h-3 w-3" />
            {onlineCount} online
          </span>
        )}
      </div>

      <div className="mt-3 min-h-[60px] space-y-1.5">
        {activities.length === 0 ? (
          <div className="flex items-center justify-center py-4">
            <p className="text-xs text-text-3">Waiting for live events...</p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {activities.slice(0, 6).map((activity, i) => (
              <motion.div
                key={`${activity.timestamp}-${i}`}
                initial={{ opacity: 0, x: -10, height: 0 }}
                animate={{ opacity: 1, x: 0, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.25 }}
                className="flex items-center gap-2 text-xs"
              >
                {activity.type === "slot_filled" ? (
                  <>
                    <span className="text-base">{activity.gameIcon}</span>
                    <span className="flex-1 truncate">
                      <span className="font-semibold text-text-1">{activity.tournamentName}</span>
                      <span className="text-text-3"> · player joined · </span>
                      <span className="font-mono text-brand">{activity.current}/{activity.max}</span>
                    </span>
                  </>
                ) : (
                  <>
                    <Users className="h-3 w-3 text-green-400" />
                    <span className="flex-1 text-text-2">A new player just signed up</span>
                  </>
                )}
                <span className="shrink-0 text-text-3">{relativeTime(new Date(activity.timestamp).toISOString())}</span>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
