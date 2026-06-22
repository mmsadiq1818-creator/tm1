import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format INR amount with Indian grouping (e.g., ₹1,00,000) */
export function formatCurrency(amount: number, withSymbol = true): string {
  const symbol = withSymbol ? "₹" : "";
  const formatted = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(Math.abs(amount));
  return `${amount < 0 ? "-" : ""}${symbol}${formatted}`;
}

/** Compact format like ₹1.2K, ₹3.4L */
export function formatCurrencyCompact(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 10000000) return `₹${(amount / 10000000).toFixed(2)}Cr`;
  if (abs >= 100000) return `₹${(amount / 100000).toFixed(2)}L`;
  if (abs >= 1000) return `₹${(amount / 1000).toFixed(1)}K`;
  return `₹${amount.toFixed(0)}`;
}

/** Relative time — 5m ago, 2h ago, just now */
export function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return "just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

/** "Today · 14:30", "Tomorrow · 09:00", "12 Jan · 18:00" */
export function formatSchedule(iso: string): { label: string; time: string } {
  const date = new Date(iso);
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dateStart = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dayDiff = Math.round(
    (dateStart.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24),
  );

  const time = date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  let label = "";
  if (dayDiff === 0) label = "TODAY";
  else if (dayDiff === 1) label = "TOMORROW";
  else if (dayDiff < 0) label = "COMPLETED";
  else
    label = date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
    });

  return { label, time };
}

/** Countdown for QR payment expiry — returns mm:ss */
export function countdown(targetIso: string): string {
  const diff = new Date(targetIso).getTime() - Date.now();
  if (diff <= 0) return "00:00";
  const min = Math.floor(diff / 60000);
  const sec = Math.floor((diff % 60000) / 1000);
  return `${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

/** Initials from name */
export function initials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

/** Generate random id */
export function genId(prefix = "id"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 11)}${Date.now().toString(36)}`;
}

/** Generate random reference string */
export function genReference(prefix = "TXN"): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`.toUpperCase();
}

/** Pick a wallet icon / color */
export function walletTypeMeta(type: "main" | "bonus" | "winning") {
  switch (type) {
    case "main":
      return { label: "Main Wallet", color: "#7C3AED", sub: "Deposits & entry fees" };
    case "bonus":
      return { label: "Bonus Wallet", color: "#3B82F6", sub: "Non-withdrawable · entry fees only" };
    case "winning":
      return { label: "Winning Wallet", color: "#10B981", sub: "Prize money · withdrawable" };
  }
}

/** Tournament status pill styling */
export function tournamentStatusMeta(status: string): {
  label: string;
  color: string;
  bg: string;
} {
  switch (status) {
    case "live":
      return { label: "LIVE", color: "#EF4444", bg: "rgba(239,68,68,0.15)" };
    case "registration_open":
      return { label: "OPEN", color: "#10B981", bg: "rgba(16,185,129,0.15)" };
    case "registration_closed":
      return { label: "CLOSED", color: "#F59E0B", bg: "rgba(245,158,11,0.15)" };
    case "completed":
      return { label: "DONE", color: "#94A3B8", bg: "rgba(148,163,184,0.15)" };
    case "cancelled":
      return { label: "CANCELLED", color: "#94A3B8", bg: "rgba(148,163,184,0.15)" };
    case "draft":
      return { label: "DRAFT", color: "#64748B", bg: "rgba(100,116,139,0.15)" };
    default:
      return { label: status.toUpperCase(), color: "#94A3B8", bg: "rgba(148,163,184,0.15)" };
  }
}

/** Banner type styling */
export function bannerTypeMeta(type: string): {
  bg: string;
  text: string;
  border: string;
  icon: string;
} {
  switch (type) {
    case "critical":
      return { bg: "#3d0a0a", text: "#fca5a5", border: "#7f1d1d", icon: "#ef4444" };
    case "warning":
      return { bg: "#3d2a00", text: "#fcd34d", border: "#78350f", icon: "#f59e0b" };
    case "info":
      return { bg: "#0a1f3d", text: "#93c5fd", border: "#1e3a5f", icon: "#3b82f6" };
    case "success":
      return { bg: "#0a2e1a", text: "#6ee7b7", border: "#065f46", icon: "#10b981" };
    case "promo":
      return { bg: "#2d0a52", text: "#c4b5fd", border: "#4c1d95", icon: "#7c3aed" };
    default:
      return { bg: "#242448", text: "#f8fafc", border: "#2E2E58", icon: "#94A3B8" };
  }
}

/** Get game slug color */
export function gameColor(slug: string): string {
  const map: Record<string, string> = {
    "pubg-mobile": "#F5A623",
    bgmi: "#FF6B35",
    "free-fire": "#FFD700",
    "cod-mobile": "#00A651",
    "mobile-legends": "#1E90FF",
    "wild-rift": "#C8A04B",
    "clash-royale": "#9B59B6",
    valorant: "#FF4655",
    "fifa-mobile": "#1F6FEB",
    "ludo-king": "#E74C3C",
  };
  return map[slug] || "#7C3AED";
}

/** Get game emoji icon (lightweight — no asset deps) */
export function gameIcon(slug: string): string {
  const map: Record<string, string> = {
    "pubg-mobile": "🎯",
    bgmi: "🎮",
    "free-fire": "🔥",
    "cod-mobile": "💥",
    "mobile-legends": "⚔️",
    "wild-rift": "🛡️",
    "clash-royale": "👑",
    valorant: "🔫",
    "fifa-mobile": "⚽",
    "ludo-king": "🎲",
  };
  return map[slug] || "🎮";
}

/** Generate single-elimination bracket from participant names */
export function generateBracket(participants: string[]): {
  rounds: { round: number; matches: { p1?: string; p2?: string; bye?: boolean }[] }[];
} {
  const n = participants.length;
  if (n < 2) return { rounds: [] };
  // Pad to next power of 2
  const nextPow2 = Math.pow(2, Math.ceil(Math.log2(n)));
  const padded = [...participants];
  while (padded.length < nextPow2) padded.push("BYE");

  // Shuffle seeds: 1 vs last, 2 vs second-last, etc.
  const seeded: string[] = new Array(nextPow2);
  let lo = 0;
  let hi = nextPow2 - 1;
  for (let i = 0; i < nextPow2; i++) {
    if (i % 2 === 0) seeded[i] = padded[lo++];
    else seeded[i] = padded[hi--];
  }

  const rounds: { round: number; matches: { p1?: string; p2?: string; bye?: boolean }[] }[] = [];
  let current = seeded;
  let round = 1;
  while (current.length > 1) {
    const matches: { p1?: string; p2?: string; bye?: boolean }[] = [];
    for (let i = 0; i < current.length; i += 2) {
      const p1 = current[i];
      const p2 = current[i + 1];
      if (p1 === "BYE" || p2 === "BYE") {
        matches.push({ p1: p1 === "BYE" ? undefined : p1, p2: p2 === "BYE" ? undefined : p2, bye: true });
      } else {
        matches.push({ p1, p2 });
      }
    }
    rounds.push({ round, matches });
    // Winners advance (mock — pick first non-bye)
    current = matches.map((m) => (m.bye ? m.p1 || m.p2 : m.p1) || "TBD");
    round++;
  }
  return { rounds };
}

// ============================================================
// BRACKET GENERATION (proper, returns Bracket type)
// ============================================================
const PLAYER_NAMES = [
  "Phoenix_AK", "GhostSniper", "VenomX", "ShadowQueen", "DragonSlayer",
  "NoobMaster69", "AcePilot", "IronWolf", "CrimsonArrow", "NightOwl",
  "ThunderBolt", "FrostBlade", "MysticRider", "SilverFox", "BlazeRunner",
  "StormBringer", "EmeraldTiger", "RapidFire", "MidnightStar", "VoidWalker",
  "NeonStrike", "PixelPirate", "QuantumLeap", "RoyalGambit", "SilentEcho",
  "TitanFall", "UrbanLegend", "VortexQueen", "WildCard", "ZeroHour",
  "ApexHunter", "BinaryBoss",
];

const ROUND_LABELS = (round: number, totalRounds: number): string => {
  const remaining = totalRounds - round + 1;
  if (remaining === 1) return "Final";
  if (remaining === 2) return "Semi-Final";
  if (remaining === 3) return "Quarter-Final";
  if (remaining === 4) return "Round of 16";
  if (remaining === 5) return "Round of 32";
  if (remaining === 6) return "Round of 64";
  return `Round ${round}`;
};

/**
 * Generate a complete single-elimination bracket.
 * If `live` is true, the first round is marked completed and the second round is live.
 * If `completed` is true, all matches are completed and a champion is crowned.
 */
export function generateTournamentBracket(
  participantCount: number,
  options: { live?: boolean; completed?: boolean; seed?: string } = {},
): import("./types").Bracket {
  const { live = false, completed = false, seed = "default" } = options;
  const n = Math.max(2, participantCount);
  const nextPow2 = Math.pow(2, Math.ceil(Math.log2(n)));
  // Cycle through PLAYER_NAMES if nextPow2 > available names
  const players: string[] = [];
  for (let i = 0; i < nextPow2; i++) {
    players.push(PLAYER_NAMES[i % PLAYER_NAMES.length] + (i >= PLAYER_NAMES.length ? `_${Math.floor(i / PLAYER_NAMES.length) + 1}` : ""));
  }

  // Seeded order: 1 vs last, 2 vs second-last
  const seeded: string[] = new Array(nextPow2);
  let lo = 0;
  let hi = nextPow2 - 1;
  for (let i = 0; i < nextPow2; i++) {
    if (i % 2 === 0) seeded[i] = players[lo++];
    else seeded[i] = players[hi--];
  }

  // Hash for deterministic winner picking
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) & 0x7fffffff;
  const pickWinner = (a: string, b: string): string => {
    hash = (hash * 1103515245 + 12345) & 0x7fffffff;
    return (hash & 1) === 0 ? a : b;
  };

  const totalRounds = Math.log2(nextPow2);
  const rounds: import("./types").Bracket["rounds"] = [];
  let current = seeded.map((name, i) => ({ id: `${i}`, name }));
  let round = 1;

  while (current.length > 1) {
    const matches: import("./types").BracketMatch[] = [];
    const winners: { id: string; name: string }[] = [];

    for (let i = 0; i < current.length; i += 2) {
      const p1 = current[i];
      const p2 = current[i + 1];
      const matchNumber = i / 2 + 1;

      let status: import("./types").BracketMatch["status"] = "scheduled";
      let winner: { id: string; name: string } | undefined;
      let score: string | undefined;

      if (completed) {
        winner = { ...pickWinnerObj(p1, p2) };
        score = `${Math.floor(Math.random() * 8) + 1}-${Math.floor(Math.random() * 8)}`;
        status = "completed";
      } else if (live) {
        // First round completed, second round live
        if (round === 1) {
          winner = { ...pickWinnerObj(p1, p2) };
          score = `${Math.floor(Math.random() * 8) + 1}-${Math.floor(Math.random() * 8)}`;
          status = "completed";
        } else if (round === 2 && current.length <= nextPow2 / 2) {
          status = "live";
          score = `${Math.floor(Math.random() * 4)}-${Math.floor(Math.random() * 4)}`;
        } else {
          status = "scheduled";
        }
      }

      matches.push({
        id: `m-${round}-${matchNumber}`,
        round,
        matchNumber,
        player1: p1 ? { id: p1.id, name: p1.name, isWinner: winner?.id === p1.id } : undefined,
        player2: p2 ? { id: p2.id, name: p2.name, isWinner: winner?.id === p2.id } : undefined,
        status,
        score,
      });

      if (winner) winners.push(winner);
      else if (status === "live") winners.push(p1 || p2); // placeholder
      else winners.push(p1 || p2); // placeholder for scheduled
    }

    rounds.push({
      round,
      label: ROUND_LABELS(round, totalRounds),
      matches,
    });

    current = winners;
    round++;
  }

  function pickWinnerObj(
    a: { id: string; name: string },
    b: { id: string; name: string },
  ): { id: string; name: string } {
    const w = pickWinner(a.name, b.name);
    return w === a.name ? a : b;
  }

  const bracket: import("./types").Bracket = { rounds };
  if (completed && current.length === 1) {
    bracket.champion = current[0];
  }
  return bracket;
}

// ============================================================
// DOUBLE-ELIMINATION BRACKET GENERATION
// ============================================================

/**
 * Generate a double-elimination bracket.
 * - Winners bracket: standard single-elim
 * - Losers bracket: losers from winners drop in, play down to one winner
 * - Grand Final: winners-bracket champion vs losers-bracket champion
 *
 * For visual simplicity we generate a representative subset:
 * - Winners bracket: full single-elim tree
 * - Losers bracket: 2-3 rounds showing the drop-in mechanic
 * - Grand Final: single match
 */
export function generateDoubleElimBracket(
  participantCount: number,
  options: { live?: boolean; completed?: boolean; seed?: string } = {},
): import("./types").DoubleElimBracket {
  const { live = false, completed = false, seed = "default" } = options;

  // Winners bracket = standard single-elim
  const winners = generateTournamentBracket(participantCount, {
    live,
    completed,
    seed: seed + "-winners",
  });

  // Losers bracket — simplified representation
  // Take all round-1 losers + round-2 losers and have them play down
  const n = Math.max(2, participantCount);
  const nextPow2 = Math.pow(2, Math.ceil(Math.log2(n)));
  // Cycle player names
  const players: string[] = [];
  for (let i = 0; i < nextPow2; i++) {
    players.push(PLAYER_NAMES[i % PLAYER_NAMES.length] + (i >= PLAYER_NAMES.length ? `_${Math.floor(i / PLAYER_NAMES.length) + 1}` : ""));
  }

  // Hash for deterministic loser picking
  let hash = 0;
  const seedStr = seed + "-losers";
  for (let i = 0; i < seedStr.length; i++) hash = (hash * 31 + seedStr.charCodeAt(i)) & 0x7fffffff;
  const pickWinner = (a: string, b: string): string => {
    hash = (hash * 1103515245 + 12345) & 0x7fffffff;
    return (hash & 1) === 0 ? a : b;
  };

  // Generate losers bracket: 3 rounds
  // Round 1: half the players (losers from winners R1)
  // Round 2: winners of R1 + losers from winners R2
  // Round 3: winners of R2 (losers bracket final)
  const losersR1Count = Math.max(2, nextPow2 / 4);
  const losersR1Players = players.slice(0, losersR1Count * 2);
  const losersR2Extra = players.slice(losersR1Count * 2, losersR1Count * 2 + losersR1Count);

  const losersRounds: import("./types").Bracket["rounds"] = [];
  let current: { id: string; name: string }[] = losersR1Players.map((name, i) => ({ id: `l-${i}`, name }));
  let round = 1;

  while (current.length > 1) {
    const matches: import("./types").BracketMatch[] = [];
    const winners: { id: string; name: string }[] = [];

    for (let i = 0; i < current.length; i += 2) {
      const p1 = current[i];
      const p2 = current[i + 1];
      const matchNumber = i / 2 + 1;

      let status: import("./types").BracketMatch["status"] = "scheduled";
      let winner: { id: string; name: string } | undefined;
      let score: string | undefined;

      if (completed) {
        const w = pickWinner(p1.name, p2.name);
        winner = w === p1.name ? p1 : p2;
        score = `${Math.floor(Math.random() * 8) + 1}-${Math.floor(Math.random() * 8)}`;
        status = "completed";
      } else if (live && round === 1) {
        const w = pickWinner(p1.name, p2.name);
        winner = w === p1.name ? p1 : p2;
        score = `${Math.floor(Math.random() * 8) + 1}-${Math.floor(Math.random() * 8)}`;
        status = "completed";
      } else if (live && round === 2) {
        status = "live";
        score = `${Math.floor(Math.random() * 4)}-${Math.floor(Math.random() * 4)}`;
      }

      matches.push({
        id: `lm-${round}-${matchNumber}`,
        round,
        matchNumber,
        player1: { id: p1.id, name: p1.name, isWinner: winner?.id === p1.id },
        player2: p2 ? { id: p2.id, name: p2.name, isWinner: winner?.id === p2.id } : undefined,
        status,
        score,
      });

      if (winner) winners.push(winner);
      else winners.push(p1);
    }

    // Inject losers from winners bracket R2 into losers R2
    if (round === 1 && losersR2Extra.length > 0) {
      losersR2Extra.forEach((name) => {
        winners.push({ id: `le-${winners.length}`, name });
      });
    }

    losersRounds.push({
      round,
      label: `Losers Round ${round}`,
      matches,
    });

    current = winners;
    round++;

    // Cap at 3 rounds for visual simplicity
    if (round > 3) break;
  }

  // Losers bracket champion
  const losersChampion = current[0];

  // Grand Final
  const winnersChampion = winners.champion || { id: "w-champ", name: players[0] };
  let grandFinal: import("./types").DoubleElimBracket["grandFinal"];
  if (winnersChampion && losersChampion) {
    const w = completed ? pickWinner(winnersChampion.name, losersChampion.name) : winnersChampion.name;
    const winnerObj = w === winnersChampion.name ? winnersChampion : losersChampion;
    grandFinal = {
      id: "gf-1",
      round: 1,
      matchNumber: 1,
      label: "Grand Final",
      player1: { id: winnersChampion.id, name: winnersChampion.name, isWinner: completed && winnerObj.id === winnersChampion.id },
      player2: { id: losersChampion.id, name: losersChampion.name, isWinner: completed && winnerObj.id === losersChampion.id },
      status: completed ? "completed" : live ? "live" : "scheduled",
      score: completed ? `${Math.floor(Math.random() * 8) + 1}-${Math.floor(Math.random() * 8)}` : undefined,
    };
  }

  const champion = completed
    ? (grandFinal?.player1?.isWinner ? winnersChampion : grandFinal?.player2?.isWinner ? losersChampion : winnersChampion)
    : undefined;

  return {
    winners,
    losers: { rounds: losersRounds },
    grandFinal,
    champion,
  };
}

/** Validate UPI ID */
export function isValidUpiId(upi: string): boolean {
  return /^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(upi);
}

/** Validate 10-digit Indian phone */
export function isValidIndianPhone(phone: string): boolean {
  return /^[6-9]\d{9}$/.test(phone.replace(/\s/g, ""));
}

/** Validate email */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/** Password strength — 0..4 */
export function passwordStrength(pw: string): {
  score: number;
  label: string;
  color: string;
} {
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  const labels = ["Too weak", "Weak", "Fair", "Good", "Strong"];
  const colors = ["#EF4444", "#F97316", "#F59E0B", "#3B82F6", "#10B981"];
  return { score, label: labels[score], color: colors[score] };
}
