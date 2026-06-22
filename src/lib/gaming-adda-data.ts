import type { GameMatch, GameMatchCard } from "./types";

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
  return {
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
}

export const GAMING_ADDA_CARDS: GameMatchCard[] = [
  // ============================================================
  // FREE FIRE MAX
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
      makeMatch("ff-1", 5028, "Solo", "Bermuda", 10, 1000, 8, 3, 20, inMinutes(15), "ongoing"),
      makeMatch("ff-2", 5030, "Solo", "Purgatory", 10, 1000, 8, 5, 20, inHours(1), "upcoming"),
      makeMatch("ff-3", 5031, "Duo", "Kalahari", 20, 2000, 10, 8, 24, inHours(2), "upcoming"),
      makeMatch("ff-4", 5032, "Squad", "Bermuda", 40, 4000, 12, 12, 24, inHours(3), "upcoming"),
      makeMatch("ff-5", 5033, "CS 1V1", "Bermuda", 25, 500, 0, 1, 2, inMinutes(30), "upcoming"),
      makeMatch("ff-6", 5034, "Lone Wolf", "Purgatory", 50, 1000, 0, 1, 2, inHours(4), "upcoming"),
    ],
  },

  // ============================================================
  // BGMI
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
      makeMatch("bg-1", 1042, "Squad", "Erangel", 50, 5000, 15, 18, 25, inMinutes(20), "ongoing"),
      makeMatch("bg-2", 1043, "Squad", "Miramar", 50, 5000, 15, 10, 25, inHours(1.5), "upcoming"),
      makeMatch("bg-3", 1044, "Duo", "Sanhok", 30, 3000, 12, 6, 24, inHours(2.5), "upcoming"),
      makeMatch("bg-4", 1045, "Solo", "Erangel", 20, 2000, 10, 4, 20, inHours(4), "upcoming"),
      makeMatch("bg-5", 1046, "Squad", "Karakin", 75, 7500, 20, 2, 25, inHours(6), "upcoming"),
      makeMatch("bg-6", 1047, "Duo", "Erangel", 30, 3000, 12, 0, 24, inHours(8), "upcoming"),
    ],
  },

  // ============================================================
  // LUDO KING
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
      makeMatch("lk-1", 201, "4P", "Classic", 10, 200, 0, 2, 4, inMinutes(10), "ongoing"),
      makeMatch("lk-2", 202, "4P", "Classic", 25, 500, 0, 1, 4, inMinutes(45), "upcoming"),
      makeMatch("lk-3", 203, "1V1", "Quick", 20, 300, 0, 0, 2, inHours(1), "upcoming"),
      makeMatch("lk-4", 204, "4P", "Classic", 50, 1000, 0, 0, 4, inHours(2), "upcoming"),
      makeMatch("lk-5", 205, "1V1", "Quick", 100, 1500, 0, 0, 2, inHours(3), "upcoming"),
    ],
  },
];
