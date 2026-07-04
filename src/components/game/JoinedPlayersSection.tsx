"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users,
  Crown,
  Search,
  ChevronDown,
  ChevronUp,
  Gamepad2,
  Calendar,
  Clock,
  Trophy,
  Crosshair,
  IndianRupee,
  Filter,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { cn, formatCurrency } from "@/lib/utils";
import type { GameMatch, GameMatchCard } from "@/lib/types";
import { getLiveMatchStatus } from "@/lib/gaming-adda-data";
import { useNow } from "@/lib/useNow";

interface JoinedUser {
  id: string;
  name: string;
  avatar?: string;
  joinedAt: string;
}

type StatusFilter = "all" | "upcoming" | "ongoing" | "completed";

/**
 * A dedicated "Joined Users" section that lists every match with its
 * joined players. Used both on the user side (My Matches → Players tab)
 * and the admin side (Admin Dashboard → Joined Users tab).
 *
 * User mode  : Only shows matches the current user has joined.
 * Admin mode : Shows ALL matches across all games (with joined users).
 */
export function JoinedPlayersSection({
  mode,
  currentUserId,
}: {
  mode: "user" | "admin";
  currentUserId?: string;
}) {
  useNow(15000); // re-render every 15s so live status stays fresh
  const { editableMatchCards, joinedMatchIds } = useAppStore();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [gameFilter, setGameFilter] = useState<string>("all");
  const [expandedMatchId, setExpandedMatchId] = useState<string | null>(null);

  // Build a flat list of { match, card, joinedUsers } entries.
  const allEntries = useMemo(() => {
    const result: { match: GameMatch; card: GameMatchCard; users: JoinedUser[] }[] = [];
    editableMatchCards.forEach((card) => {
      card.matches.forEach((match) => {
        const users = match.joinedUsers || [];
        if (mode === "user") {
          // Only include matches the current user has joined.
          if (!joinedMatchIds.includes(match.id)) return;
        } else {
          // Admin: include any match with at least one joined user.
          if (users.length === 0) return;
        }
        result.push({ match, card, users });
      });
    });
    return result;
  }, [editableMatchCards, joinedMatchIds, mode]);

  // Game options for filter dropdown — only games that appear in the entries.
  const gameOptions = useMemo(() => {
    const slugs = new Set(allEntries.map((e) => e.card.gameSlug));
    return Array.from(slugs).map((slug) => {
      const card = allEntries.find((e) => e.card.gameSlug === slug)?.card;
      return { slug, name: card?.gameName || slug, icon: card?.icon || "🎮", color: card?.primaryColor || "#7C3AED" };
    });
  }, [allEntries]);

  // Apply filters
  const filtered = useMemo(() => {
    return allEntries
      .filter((e) => {
        if (statusFilter === "all") return true;
        return getLiveMatchStatus(e.match) === statusFilter;
      })
      .filter((e) => (gameFilter === "all" ? true : e.card.gameSlug === gameFilter))
      .filter((e) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        // Search by match name, mode, map, game name, OR by player name.
        const inMatch =
          e.match.title.toLowerCase().includes(q) ||
          e.match.mode.toLowerCase().includes(q) ||
          e.match.map.toLowerCase().includes(q) ||
          e.card.gameName.toLowerCase().includes(q);
        const inPlayers = e.users.some((u) => u.name.toLowerCase().includes(q));
        return inMatch || inPlayers;
      })
      .sort((a, b) => {
        // Sort: ongoing first, then upcoming (soonest first), then completed.
        const sa = getLiveMatchStatus(a.match);
        const sb = getLiveMatchStatus(b.match);
        const order: Record<string, number> = { ongoing: 0, upcoming: 1, completed: 2 };
        if (sa !== sb) return order[sa] - order[sb];
        return new Date(a.match.startTime).getTime() - new Date(b.match.startTime).getTime();
      });
  }, [allEntries, statusFilter, gameFilter, search]);

  // Aggregate stats
  const stats = useMemo(() => {
    const totalPlayers = allEntries.reduce((s, e) => s + e.users.length, 0);
    const uniquePlayers = new Set(allEntries.flatMap((e) => e.users.map((u) => u.id))).size;
    const totalSlots = allEntries.reduce((s, e) => s + e.match.slotsTotal, 0);
    const filledSlots = allEntries.reduce((s, e) => s + e.users.length, 0);
    const liveCount = allEntries.filter((e) => getLiveMatchStatus(e.match) === "ongoing").length;
    return { totalPlayers, uniquePlayers, totalSlots, filledSlots, liveCount, matchCount: allEntries.length };
  }, [allEntries]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-text-1">
            <Users className="h-4 w-4 text-brand" />
            Joined Players
          </h3>
          <p className="mt-0.5 text-[11px] text-text-3">
            {mode === "admin"
              ? "See exactly who has joined each match — across every game."
              : "View every player who joined alongside you in your matches."}
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatTile icon={Users} label="Matches" value={stats.matchCount.toString()} color="#7C3AED" />
        <StatTile icon={Crown} label="Unique Players" value={stats.uniquePlayers.toString()} color="#F59E0B" />
        <StatTile icon={Crosshair} label="Slots Filled" value={`${stats.filledSlots}/${stats.totalSlots}`} color="#10B981" />
        <StatTile
          icon={Clock}
          label="Live Now"
          value={stats.liveCount.toString()}
          color="#EF4444"
          pulse={stats.liveCount > 0}
        />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Status filter */}
        {(["all", "upcoming", "ongoing", "completed"] as StatusFilter[]).map((s) => {
          const count =
            s === "all"
              ? allEntries.length
              : allEntries.filter((e) => getLiveMatchStatus(e.match) === s).length;
          return (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={cn(
                "rounded-md border px-2.5 py-1 text-[11px] font-semibold capitalize transition-colors",
                statusFilter === s
                  ? "border-brand bg-brand/15 text-brand"
                  : "border-token bg-overlay text-text-2 hover:text-text-1",
              )}
            >
              {s}
              {count > 0 && <span className="ml-1 opacity-60">({count})</span>}
            </button>
          );
        })}

        {/* Game filter */}
        {gameOptions.length > 1 && (
          <select
            value={gameFilter}
            onChange={(e) => setGameFilter(e.target.value)}
            className="rounded-md border border-token bg-overlay px-2 py-1 text-[11px] font-semibold text-text-2 focus:border-brand focus:outline-none"
          >
            <option value="all">All Games</option>
            {gameOptions.map((g) => (
              <option key={g.slug} value={g.slug}>
                {g.icon} {g.name}
              </option>
            ))}
          </select>
        )}

        {/* Search */}
        <div className="relative ml-auto w-full sm:w-56">
          <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search match or player..."
            className="w-full rounded-md border border-token bg-overlay py-1 pl-7 pr-2 text-[11px] text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
          />
        </div>
      </div>

      {/* Empty state */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-token bg-overlay/30 py-12 text-center">
          <Users className="mx-auto h-8 w-8 text-text-3" />
          <p className="mt-2 text-sm font-semibold text-text-2">
            {search || statusFilter !== "all" || gameFilter !== "all"
              ? "No matches match your filters"
              : mode === "user"
                ? "You haven't joined any matches yet"
                : "No players have joined any matches yet"}
          </p>
          <p className="mt-1 text-[11px] text-text-3">
            {search || statusFilter !== "all" || gameFilter !== "all"
              ? "Try clearing filters to see more."
              : "Joined players will appear here automatically."}
          </p>
        </div>
      ) : (
        /* List of matches with their joined users */
        <div className="space-y-3">
          {filtered.map(({ match, card, users }, idx) => (
            <JoinedPlayersCard
              key={match.id}
              match={match}
              card={card}
              users={users}
              currentUserId={currentUserId}
              index={idx}
              expanded={expandedMatchId === match.id}
              onToggle={() =>
                setExpandedMatchId(expandedMatchId === match.id ? null : match.id)
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================
// Sub-components
// ============================================================

function StatTile({
  icon: Icon,
  label,
  value,
  color,
  pulse,
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  label: string;
  value: string;
  color: string;
  pulse?: boolean;
}) {
  return (
    <div className="rounded-xl border border-token bg-raised p-3">
      <div className="flex items-center justify-between">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ backgroundColor: `${color}22` }}>
          <Icon className="h-3.5 w-3.5" style={{ color }} />
        </div>
        {pulse && (
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
          </span>
        )}
      </div>
      <p className="mt-2 font-mono text-base font-bold text-text-1">{value}</p>
      <p className="text-[9px] uppercase tracking-wide text-text-3">{label}</p>
    </div>
  );
}

/**
 * Card showing a single match with its joined players.
 * Click to expand/collapse the full player list.
 */
function JoinedPlayersCard({
  match,
  card,
  users,
  currentUserId,
  index,
  expanded,
  onToggle,
}: {
  match: GameMatch;
  card: GameMatchCard;
  users: JoinedUser[];
  currentUserId?: string;
  index: number;
  expanded: boolean;
  onToggle: () => void;
}) {
  const status = getLiveMatchStatus(match);
  const fillPercent = match.slotsTotal > 0 ? (users.length / match.slotsTotal) * 100 : 0;
  const schedule = new Date(match.startTime);
  const dateStr = schedule.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit" });
  const timeStr = schedule.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });

  const sorted = [...users].sort(
    (a, b) => new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime(),
  );

  const previewCount = expanded ? sorted.length : 6;
  const previewUsers = sorted.slice(0, previewCount);
  const hiddenCount = sorted.length - previewUsers.length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.04, 0.4) }}
      className="overflow-hidden rounded-xl border bg-raised"
      style={{ borderLeftWidth: "3px", borderLeftColor: card.primaryColor }}
    >
      {/* Header row — clickable */}
      <button
        onClick={onToggle}
        className="flex w-full items-center gap-3 p-3 text-left transition-colors hover:bg-overlay/30"
      >
        {/* Game icon */}
        <div className="text-2xl shrink-0">{card.icon}</div>

        {/* Match info */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="truncate text-sm font-bold text-text-1">{match.title}</p>
            <StatusBadge status={status} />
          </div>
          <p className="truncate text-[11px] text-text-3">
            {card.gameName} · {match.mode} · {match.map}
          </p>
          <p className="mt-0.5 flex items-center gap-2 text-[10px] text-text-3">
            <span className="flex items-center gap-0.5">
              <Calendar className="h-2.5 w-2.5" /> {dateStr}
            </span>
            <span className="flex items-center gap-0.5">
              <Clock className="h-2.5 w-2.5" /> {timeStr}
            </span>
            <span className="flex items-center gap-0.5 text-gold">
              <IndianRupee className="h-2.5 w-2.5" /> {match.entryFee}
            </span>
            <span className="flex items-center gap-0.5 text-blue-400">
              <Crosshair className="h-2.5 w-2.5" /> {match.perKill > 0 ? `₹${match.perKill}` : "—"}
            </span>
          </p>
        </div>

        {/* Slots summary */}
        <div className="text-right shrink-0">
          <p className="font-mono text-sm font-bold text-text-1">
            {users.length}
            <span className="text-text-3">/{match.slotsTotal}</span>
          </p>
          <p className="text-[9px] uppercase tracking-wide text-text-3">joined</p>
        </div>

        {/* Expand icon */}
        <div className="shrink-0 text-text-3">
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </div>
      </button>

      {/* Slots progress bar */}
      <div className="px-3">
        <div className="h-1 overflow-hidden rounded-full bg-overlay">
          <div
            className="h-full rounded-full transition-all"
            style={{
              width: `${fillPercent}%`,
              backgroundColor:
                fillPercent >= 90 ? "#EF4444" : fillPercent >= 50 ? "#F59E0B" : card.primaryColor,
            }}
          />
        </div>
      </div>

      {/* Player chips — always visible (preview) */}
      <div className="p-3">
        <div className="mb-2 flex items-center gap-1.5">
          <Users className="h-3 w-3 text-text-2" />
          <p className="text-[10px] font-bold uppercase tracking-wide text-text-2">
            Players ({users.length}/{match.slotsTotal})
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <AnimatePresence initial={false}>
            {previewUsers.map((user, idx) => {
              const isMe = user.id === currentUserId;
              const isFirst = idx === 0;
              return (
                <motion.div
                  key={user.id}
                  layout
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.85 }}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold",
                    isMe
                      ? "border-brand/40 bg-brand/15 text-brand"
                      : "border-token bg-overlay text-text-2",
                  )}
                  title={`${user.name} · joined ${new Date(user.joinedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`}
                >
                  <div
                    className="flex h-5 w-5 items-center justify-center rounded-md text-[10px] font-bold text-white"
                    style={{ backgroundColor: isFirst ? "#F59E0B" : card.primaryColor }}
                  >
                    {isFirst ? <Crown className="h-3 w-3" /> : user.avatar || user.name.charAt(0)}
                  </div>
                  <span className="max-w-[100px] truncate">
                    {user.name.length > 14 ? user.name.substring(0, 12) + "…" : user.name}
                  </span>
                  {isMe && <span className="text-[9px] opacity-80">(You)</span>}
                  <span className="font-mono text-[9px] text-text-3">#{idx + 1}</span>
                </motion.div>
              );
            })}
          </AnimatePresence>
          {!expanded && hiddenCount > 0 && (
            <button
              onClick={onToggle}
              className="flex items-center gap-1 rounded-lg border border-dashed border-token bg-overlay/40 px-2 py-1 text-[11px] font-semibold text-text-2 hover:text-text-1"
            >
              +{hiddenCount} more
              <ChevronDown className="h-3 w-3" />
            </button>
          )}
        </div>

        {/* Expanded: full list with timestamps */}
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-3 overflow-hidden"
          >
            <div className="rounded-lg border border-token bg-overlay/30">
              <div className="grid grid-cols-12 gap-2 border-b border-token bg-overlay/50 px-2 py-1.5 text-[9px] font-bold uppercase tracking-wide text-text-3">
                <div className="col-span-1">#</div>
                <div className="col-span-6">Player</div>
                <div className="col-span-3">Joined At</div>
                <div className="col-span-2 text-right">Tag</div>
              </div>
              <div className="max-h-64 overflow-y-auto">
                {sorted.map((user, idx) => {
                  const isMe = user.id === currentUserId;
                  const isFirst = idx === 0;
                  return (
                    <div
                      key={user.id}
                      className={cn(
                        "grid grid-cols-12 gap-2 border-b border-token/50 px-2 py-1.5 text-[11px] last:border-b-0",
                        isMe && "bg-brand/10",
                      )}
                    >
                      <div className="col-span-1 font-mono text-text-3">{idx + 1}</div>
                      <div className="col-span-6 flex items-center gap-1.5 min-w-0">
                        <div
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-bold text-white"
                          style={{ backgroundColor: isFirst ? "#F59E0B" : card.primaryColor }}
                        >
                          {isFirst ? <Crown className="h-3 w-3" /> : user.avatar || user.name.charAt(0)}
                        </div>
                        <span className="truncate font-semibold text-text-1">{user.name}</span>
                      </div>
                      <div className="col-span-3 text-text-3">
                        {new Date(user.joinedAt).toLocaleTimeString("en-IN", {
                          hour: "2-digit",
                          minute: "2-digit",
                          hour12: true,
                        })}
                      </div>
                      <div className="col-span-2 text-right">
                        {isMe ? (
                          <span className="rounded bg-brand/20 px-1.5 py-0.5 text-[9px] font-bold text-brand">YOU</span>
                        ) : isFirst ? (
                          <span className="rounded bg-gold/20 px-1.5 py-0.5 text-[9px] font-bold text-gold">FIRST</span>
                        ) : (
                          <span className="text-[9px] text-text-3">—</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}

function StatusBadge({ status }: { status: "upcoming" | "ongoing" | "completed" }) {
  if (status === "ongoing") {
    return (
      <span className="flex items-center gap-0.5 rounded bg-red-500/15 px-1 py-0.5 text-[8px] font-bold uppercase text-red-400">
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500" />
        </span>
        LIVE
      </span>
    );
  }
  if (status === "upcoming") {
    return (
      <span className="rounded bg-green-500/15 px-1 py-0.5 text-[8px] font-bold uppercase text-green-400">
        UPCOMING
      </span>
    );
  }
  return (
    <span className="rounded bg-slate-500/15 px-1 py-0.5 text-[8px] font-bold uppercase text-slate-400">
      COMPLETED
    </span>
  );
}
