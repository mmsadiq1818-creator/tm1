import type { GameMatch, GameMatchCard, MatchLeaderboardEntry } from "./types";

// ============================================================
// GAMING ADDA — Match data for the 3 game cards
// Matches the format shown in the reference video:
// - Match name/number
// - Date & time
// - Prize pool
// - Per kill amount
// - Slots filled (X/Y) with progress
// - Entry fee + join button
// - Status badges (mode, map)
// ============================================================

const now = Date.now();
const inHours = (h: number) => new Date(now + h * 3600 * 1000).toISOString();
const inMinutes = (m: number) => new Date(now + m * 60 * 1000).toISOString();

// Generate deterministic room credentials from match ID
export function genRoomId(matchId: string): string {
  let hash = 0;
  for (let i = 0; i < matchId.length; i++) hash = (hash * 31 + matchId.charCodeAt(i)) & 0x7fffffff;
  return `${(hash % 900000 + 100000).toString()}`;
}
export function genRoomPassword(matchId: string): string {
  let hash = 0;
  for (let i = 0; i < matchId.length; i++) hash = (hash * 37 + matchId.charCodeAt(i) * 7) & 0x7fffffff;
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let pw = "";
  let h = hash;
  for (let i = 0; i < 6; i++) {
    pw += chars[h % chars.length];
    h = Math.floor(h / chars.length) + hash;
  }
  return pw;
}

// Generate a per-kill leaderboard for a match
function genLeaderboard(matchId: string, perKill: number, maxSlots: number): MatchLeaderboardEntry[] {
  if (perKill === 0) return []; // No per-kill leaderboard for Ludo/CS matches
  const playerNames = [
    "Phoenix_AK", "GhostSniper", "VenomX", "ShadowQueen", "DragonSlayer",
    "NoobMaster69", "AcePilot", "IronWolf", "CrimsonArrow", "NightOwl",
    "ThunderBolt", "FrostBlade", "MysticRider", "SilverFox", "BlazeRunner",
    "StormBringer", "EmeraldTiger", "RapidFire", "MidnightStar", "VoidWalker",
  ];
  let hash = 0;
  for (let i = 0; i < matchId.length; i++) hash = (hash * 31 + matchId.charCodeAt(i)) & 0x7fffffff;
  const count = Math.min(maxSlots, 10); // Show top 10
  const entries: MatchLeaderboardEntry[] = [];
  for (let i = 0; i < count; i++) {
    hash = (hash * 1103515245 + 12345) & 0x7fffffff;
    const kills = Math.floor((hash % 12) + (i < 3 ? 5 : 0)); // Top 3 have more kills
    const prizeWon = kills * perKill + (i === 0 ? 125 : i === 1 ? 75 : i === 2 ? 40 : 0);
    entries.push({
      rank: i + 1,
      playerName: i === 3 ? "Arjun Sharma" : playerNames[i % playerNames.length],
      kills,
      prizeWon,
      isCurrentUser: i === 3,
    });
  }
  return entries.sort((a, b) => b.kills - a.kills).map((e, i) => ({ ...e, rank: i + 1 }));
}

function makeMatch(
  id: string,
  number: number,
  mode: "Solo" | "Duo" | "Squad" | "CS 1V1" | "CS 2V2" | "Lone Wolf" | "1V1" | "4P",
  map: string,
  entryFee: number,
  prizePool: number,
  perKill: number,
  filled: number,
  max: number,
  startTime: string,
  status: "ongoing" | "upcoming" | "completed" = "upcoming",
): GameMatch {
  const match: GameMatch = {
    id,
    matchNumber: number,
    title: `Match #${number}`,
    mode,
    map,
    entryFee,
    prizePool,
    perKill,
    slotsFilled: filled,
    slotsTotal: max,
    startTime,
    status,
  };

  // Ongoing matches have room credentials visible
  if (status === "ongoing") {
    match.roomId = genRoomId(id);
    match.roomPassword = genRoomPassword(id);
    match.leaderboard = genLeaderboard(id, perKill, max);
  }
  // Completed matches have final leaderboard
  if (status === "completed") {
    match.leaderboard = genLeaderboard(id, perKill, max);
  }

  return match;
}

export const GAMING_ADDA_CARDS: GameMatchCard[] = [
  // ============================================================
  // FREE FIRE MAX — perKill = ₹2
  // ============================================================
  {
    id: "card-ff-max",
    gameName: "Free Fire MAX",
    gameSlug: "free-fire-max",
    icon: "🔥",
    primaryColor: "#FFD700",
    accentColor: "#FFC200",
    bannerText: "FREE FIRE MAX",
    totalMatches: 6,
    matches: [
      // Starts 5 min ago → LIVE now (within 30-min match window)
      makeMatch("ff-1", 1001, "Solo", "Bermuda", 2, 250, 2, 3, 20, inMinutes(-5), "ongoing"),
      // Starts in 1 min → will auto-transition to LIVE in ~60 seconds
      makeMatch("ff-2", 1002, "Solo", "Purgatory", 2, 250, 2, 5, 20, inMinutes(1), "upcoming"),
      makeMatch("ff-3", 1003, "Duo", "Kalahari", 5, 500, 2, 8, 24, inHours(2), "upcoming"),
      makeMatch("ff-4", 1004, "Squad", "Bermuda", 10, 1000, 2, 12, 24, inHours(3), "upcoming"),
      makeMatch("ff-5", 1005, "CS 1V1", "Bermuda", 5, 125, 0, 1, 2, inMinutes(30), "upcoming"),
      makeMatch("ff-6", 1006, "Lone Wolf", "Purgatory", 10, 250, 0, 1, 2, inHours(4), "upcoming"),
    ],
  },

  // ============================================================
  // BGMI — perKill = ₹2
  // ============================================================
  {
    id: "card-bgmi",
    gameName: "BGMI",
    gameSlug: "bgmi",
    icon: "🎮",
    primaryColor: "#FF6B35",
    accentColor: "#E55A25",
    bannerText: "BGMI",
    totalMatches: 6,
    matches: [
      makeMatch("bg-1", 1007, "Squad", "Erangel", 10, 1250, 2, 18, 25, inMinutes(20), "ongoing"),
      makeMatch("bg-2", 1008, "Squad", "Miramar", 10, 1250, 2, 10, 25, inHours(1.5), "upcoming"),
      makeMatch("bg-3", 1009, "Duo", "Sanhok", 5, 750, 2, 6, 24, inHours(2.5), "upcoming"),
      makeMatch("bg-4", 1010, "Solo", "Erangel", 5, 500, 2, 4, 20, inHours(4), "upcoming"),
      makeMatch("bg-5", 1011, "Squad", "Karakin", 15, 1900, 2, 2, 25, inHours(6), "upcoming"),
      makeMatch("bg-6", 1012, "Duo", "Erangel", 5, 750, 2, 0, 24, inHours(8), "upcoming"),
    ],
  },

  // ============================================================
  // LUDO KING — no per-kill
  // ============================================================
  {
    id: "card-ludo",
    gameName: "Ludo King",
    gameSlug: "ludo-king",
    icon: "🎲",
    primaryColor: "#E74C3C",
    accentColor: "#D63C2C",
    bannerText: "LUDO KING",
    totalMatches: 5,
    matches: [
      makeMatch("lk-1", 1013, "4P", "Classic", 2, 50, 0, 2, 4, inMinutes(10), "ongoing"),
      makeMatch("lk-2", 1014, "4P", "Classic", 5, 125, 0, 1, 4, inMinutes(45), "upcoming"),
      makeMatch("lk-3", 1015, "1V1", "Quick", 5, 75, 0, 0, 2, inHours(1), "upcoming"),
      makeMatch("lk-4", 1016, "4P", "Classic", 10, 250, 0, 0, 4, inHours(2), "upcoming"),
      makeMatch("lk-5", 1017, "1V1", "Quick", 25, 375, 0, 0, 2, inHours(3), "upcoming"),
    ],
  },
];

// ============================================================
// HELPERS — room credentials + match timing
// ============================================================

/** Match duration in milliseconds (30 minutes) */
export const MATCH_DURATION_MS = 30 * 60 * 1000;

/**
 * Compute the LIVE status of a match based on current time vs startTime.
 * This replaces the static `match.status` field for all display logic.
 *
 *   now < startTime                        → "upcoming"
 *   startTime ≤ now < startTime + 30 min   → "ongoing" (LIVE)
 *   now ≥ startTime + 30 min               → "completed"
 *
 * This ensures matches auto-transition to LIVE in real-time without
 * needing admin intervention or page refresh.
 */
export function getLiveMatchStatus(match: GameMatch): "upcoming" | "ongoing" | "completed" {
  const now = Date.now();
  const startMs = new Date(match.startTime).getTime();
  if (now < startMs) return "upcoming";
  if (now < startMs + MATCH_DURATION_MS) return "ongoing";
  return "completed";
}

/**
 * Compute the LIVE status of a TOURNAMENT based on current time vs startTime.
 *   cancelled/draft → keep static status
 *   now < startTime → "registration_open"
 *   startTime ≤ now < startTime + 3h → "live"
 *   now ≥ startTime + 3h → "completed"
 */
export function getLiveTournamentStatus(t: { status: string; startTime: string }): string {
  if (t.status === "cancelled") return "cancelled";
  if (t.status === "draft") return "draft";
  if (t.status === "completed") return "completed";
  const now = Date.now();
  const startMs = new Date(t.startTime).getTime();
  const TOURNAMENT_DURATION = 3 * 60 * 60 * 1000;
  if (now < startMs) return "registration_open";
  if (now < startMs + TOURNAMENT_DURATION) return "live";
  return "completed";
}

/** Check if room credentials should be visible (5 min before start time) */
export function shouldShowRoomCredentials(match: GameMatch): boolean {
  const liveStatus = getLiveMatchStatus(match);
  if (liveStatus === "ongoing") return true;
  if (liveStatus === "upcoming") {
    const startMs = new Date(match.startTime).getTime();
    const fiveMinBefore = startMs - 5 * 60 * 1000;
    return Date.now() >= fiveMinBefore;
  }
  return false;
}

/** Get room credentials for a match — generates on the fly if within 5 min window */
export function getRoomCredentials(match: GameMatch): { roomId: string; roomPassword: string } | null {
  if (!shouldShowRoomCredentials(match)) return null;
  // Use stored credentials if available, otherwise generate
  return {
    roomId: match.roomId || genRoomId(match.id),
    roomPassword: match.roomPassword || genRoomPassword(match.id),
  };
}

/** Find a match by ID across all game cards */
export function findMatchById(matchId: string, cards?: GameMatchCard[]): { match: GameMatch; card: GameMatchCard } | null {
  const searchCards = cards || GAMING_ADDA_CARDS;
  for (const card of searchCards) {
    const match = card.matches.find((m) => m.id === matchId);
    if (match) return { match, card };
  }
  return null;
}

/**
 * Compute the next sequential match number across ALL game cards.
 * Returns max(existing matchNumbers) + 1, or a base of 1001 if no matches exist.
 *
 * Used by `createNewMatch` and `createTournament` so that every new match
 * gets the next sequential #number (1001, 1002, 1003, ...) regardless of
 * which game card it belongs to.
 */
export function getNextMatchNumber(cards: GameMatchCard[]): number {
  let max = 1000; // base — first match will be #1001
  for (const card of cards) {
    for (const match of card.matches) {
      if (match.matchNumber > max) {
        max = match.matchNumber;
      }
    }
  }
  return max + 1;
}
