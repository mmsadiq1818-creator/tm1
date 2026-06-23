import type {
  GameCategory,
  Tournament,
  User,
  Wallet,
  Transaction,
  Banner,
  LeaderboardEntry,
  Participant,
  NotificationItem,
  WithdrawRequest,
  Achievement,
  ProfileCustomization,
  DailyChallenge,
} from "./types";

// ============================================================
// GAME CATEGORIES — Only 3 games: Free Fire MAX, BGMI, Ludo King
// ============================================================
export const GAME_CATEGORIES: GameCategory[] = [
  {
    id: "g1",
    name: "Free Fire MAX",
    slug: "free-fire-max",
    category: "battle_royale",
    description: "Fast-paced battle royale · 50 players · 10 min matches",
    iconUrl: "🔥",
    primaryColor: "#FFD700",
    accentColor: "#FFC200",
    isActive: true,
    isFeatured: true,
    totalTournaments: 1542,
    activeTournaments: 19,
    totalPrizesDistributed: 2980000,
    sortOrder: 1,
    platform: "mobile",
  },
  {
    id: "g2",
    name: "BGMI",
    slug: "bgmi",
    category: "battle_royale",
    description: "Battlegrounds Mobile India · Squad / Duo / Solo",
    iconUrl: "🎮",
    primaryColor: "#FF6B35",
    accentColor: "#E55A25",
    isActive: true,
    isFeatured: true,
    totalTournaments: 986,
    activeTournaments: 11,
    totalPrizesDistributed: 3650000,
    sortOrder: 2,
    platform: "mobile",
  },
  {
    id: "g3",
    name: "Ludo King",
    slug: "ludo-king",
    category: "casual",
    description: "Classic board game · 1v1 / 4-player · Quick matches",
    iconUrl: "🎲",
    primaryColor: "#E74C3C",
    accentColor: "#D63C2C",
    isActive: true,
    isFeatured: true,
    totalTournaments: 524,
    activeTournaments: 7,
    totalPrizesDistributed: 410000,
    sortOrder: 3,
    platform: "mobile",
  },
];

// ============================================================
// TOURNAMENTS
// ============================================================
function makeTournament(
  id: string,
  game: GameCategory,
  name: string,
  entryFee: number,
  maxParticipants: number,
  currentParticipants: number,
  status: Tournament["status"],
  startInHours: number,
  type: Tournament["type"] = "single_elimination",
): Tournament {
  const commissionRate = 0.1;
  const grossPool = entryFee * maxParticipants;
  const prizePool = Math.round(grossPool * (1 - commissionRate));
  const winnerCount =
    type === "league" ? 8 : type === "round_robin" ? 4 : type === "double_elimination" ? 4 : 3;
  const distribution = Array.from({ length: winnerCount }, (_, i) => {
    const rank = i + 1;
    const percentage =
      rank === 1 ? 0.5 : rank === 2 ? 0.25 : rank === 3 ? 0.12 : rank === 4 ? 0.06 : 0.02;
    return {
      rank,
      amount: Math.round((prizePool * percentage) / 10) * 10,
      percentage: Math.round(percentage * 100),
    };
  });

  const startTime = new Date(Date.now() + startInHours * 3600 * 1000).toISOString();
  const endTime = new Date(Date.now() + (startInHours + 3) * 3600 * 1000).toISOString();
  const registrationCloseTime = new Date(
    Date.now() + (startInHours - 0.25) * 3600 * 1000,
  ).toISOString();

  return {
    id,
    name,
    game: game.name,
    gameSlug: game.slug,
    gameCategoryId: game.id,
    gameIcon: game.iconUrl,
    gamePrimaryColor: game.primaryColor,
    description: `${name} — ${game.name} tournament. ${maxParticipants} players compete in ${type.replace("_", " ")} format for a prize pool of ₹${prizePool.toLocaleString("en-IN")}. Show your skills, dominate the lobby, take home the crown.`,
    rules: [
      `1. Entry fee ₹${entryFee} is non-refundable once the tournament starts.`,
      `2. Be online 10 minutes before the start time. Late joiners will be disqualified.`,
      `3. Room ID and password will be shared 5 minutes before start via in-app notification.`,
      `4. Use of hacks, mods, or third-party tools results in permanent ban + forfeit.`,
      `5. Disconnections mid-match count as elimination — no remakes.`,
      `6. Top ${winnerCount} players win prizes credited to winning wallet within 30 minutes.`,
      `7. Tournament organizers reserve the right to reschedule or cancel with full refund.`,
    ].join("\n"),
    entryFee,
    prizePool,
    commissionRate,
    prizeDistribution: distribution,
    type,
    maxParticipants,
    currentParticipants,
    winnerCount,
    status,
    startTime,
    endTime,
    registrationCloseTime,
    createdAt: new Date(Date.now() - 3600 * 1000 * 24).toISOString(),
  };
}

const ff = GAME_CATEGORIES[0]; // Free Fire MAX
const bgmi = GAME_CATEGORIES[1]; // BGMI
const ludo = GAME_CATEGORIES[2]; // Ludo King

export const TOURNAMENTS: Tournament[] = [
  // LIVE
  makeTournament("t1", ff, "Free Fire MAX — Pro League Season 4", 99, 100, 100, "live", -0.5, "single_elimination"),
  makeTournament("t2", bgmi, "BGMI Solo Showdown", 49, 50, 50, "live", -1, "single_elimination"),
  makeTournament("t3", ff, "Free Fire MAX Friday Frenzy", 25, 50, 48, "live", -0.25, "single_elimination"),
  makeTournament("t4", bgmi, "BGMI Squad Championship", 199, 32, 32, "live", -0.75, "single_elimination"),
  makeTournament("t25", ff, "Free Fire MAX Double Elim Cup", 149, 16, 16, "live", -1.5, "double_elimination"),
  makeTournament("t26", ludo, "Ludo King Live Showdown", 19, 16, 14, "live", -0.5, "single_elimination"),
  // OPEN — starting soon
  makeTournament("t5", ff, "Weekend Warrior — Free Fire MAX Squad", 149, 100, 78, "registration_open", 2, "single_elimination"),
  makeTournament("t6", bgmi, "BGMI Duo Domination", 79, 50, 32, "registration_open", 3.5, "single_elimination"),
  makeTournament("t7", ff, "Free Fire MAX Clash Cup", 39, 50, 12, "registration_open", 5, "single_elimination"),
  makeTournament("t8", bgmi, "BGMI Tactical Ops", 99, 32, 8, "registration_open", 6, "double_elimination"),
  makeTournament("t9", ff, "Free Fire MAX Battle Arena", 249, 16, 4, "registration_open", 8, "league"),
  makeTournament("t10", ludo, "Ludo King Mega Cup", 19, 100, 67, "registration_open", 1, "single_elimination"),
  makeTournament("t13", ludo, "Ludo King Quick Cup", 10, 50, 22, "registration_open", 4, "single_elimination"),
  makeTournament("t14", ff, "Free Fire MAX — Qualifier", 49, 100, 41, "registration_open", 24, "single_elimination"),
  makeTournament("t15", bgmi, "BGMI Squad Championship", 199, 50, 23, "registration_open", 26, "double_elimination"),
  makeTournament("t16", ff, "Free Fire MAX Pro Series", 99, 50, 9, "registration_open", 30, "league"),
  makeTournament("t17", ludo, "Ludo King 1V1 Quick Match", 20, 32, 5, "registration_open", 48, "single_elimination"),
  makeTournament("t18", ff, "Free Fire MAX Late Night Lobby", 29, 50, 14, "registration_open", 0.5, "single_elimination"),
  // CLOSED
  makeTournament("t19", bgmi, "BGMI Semi Final", 99, 100, 100, "registration_closed", 1, "single_elimination"),
  // COMPLETED
  makeTournament("t20", ff, "Free Fire MAX — Season 3 Final", 99, 100, 100, "completed", -48, "single_elimination"),
  makeTournament("t21", ff, "Free Fire MAX World Cup Qualifier", 49, 50, 50, "completed", -72, "single_elimination"),
  makeTournament("t22", bgmi, "BGMI Diwali Dhamaka", 199, 50, 50, "completed", -120, "league"),
  makeTournament("t23", bgmi, "BGMI Predator Cup", 249, 32, 32, "completed", -96, "double_elimination"),
  makeTournament("t24", ludo, "Ludo King India Open", 99, 32, 32, "completed", -240, "single_elimination"),
];

// ============================================================
// USER (current logged-in user)
// ============================================================
export const CURRENT_USER: User = {
  id: "u1",
  name: "Arjun Sharma",
  email: "arjun.sharma@gmail.com",
  phone: "9876543210",
  avatar: undefined,
  referralCode: "ARJUN50",
  referredBy: undefined,
  role: "user",
  isBanned: false,
  kycStatus: "approved",
  kycDetails: {
    status: "approved",
    panNumber: "ABCDE1234F",
    aadhaarNumber: "XXXX-XXXX-1234",
    fullName: "Arjun Sharma",
    dateOfBirth: "1995-08-15",
    bankAccountNumber: "12345678901",
    ifscCode: "HDFC0001234",
    bankName: "HDFC Bank",
    upiId: "arjun@okhdfcbank",
    submittedAt: new Date(Date.now() - 89 * 24 * 3600 * 1000).toISOString(),
    approvedAt: new Date(Date.now() - 88 * 24 * 3600 * 1000).toISOString(),
  },
  tournamentsPlayed: 47,
  tournamentsWon: 9,
  totalEarnings: 18450,
  createdAt: new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString(),
};

// Admin user for admin dashboard access
export const ADMIN_USER: User = {
  ...CURRENT_USER,
  id: "a1",
  name: "TournamentHub Admin",
  email: "admin@tournamenthub.com",
  role: "admin",
  referralCode: "ADMIN99",
  tournamentsPlayed: 0,
  tournamentsWon: 0,
  totalEarnings: 0,
};

export const CURRENT_WALLET: Wallet = {
  userId: "u1",
  mainBalance: 1250,
  bonusBalance: 50,
  winningBalance: 4280,
  isFrozen: false,
  totalDeposited: 8000,
  totalWithdrawn: 3000,
  totalWon: 18450,
};

// ============================================================
// TRANSACTIONS
// ============================================================
export const TRANSACTIONS: Transaction[] = [
  {
    id: "tx1",
    userId: "u1",
    walletId: "w1",
    type: "prize",
    walletType: "winning",
    amount: 1500,
    balanceBefore: 2780,
    balanceAfter: 4280,
    status: "success",
    reference: "TXN_PRIZE_T20",
    tournamentId: "t20",
    tournamentName: "Free Fire MAX — Season 3 Final",
    note: "Won Rank #1 in Free Fire MAX — Season 3 Final",
    createdAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
  },
  {
    id: "tx2",
    userId: "u1",
    walletId: "w1",
    type: "entry_fee",
    walletType: "main",
    amount: -99,
    balanceBefore: 1349,
    balanceAfter: 1250,
    status: "success",
    reference: "TXN_ENTRY_T20",
    tournamentId: "t20",
    tournamentName: "Free Fire MAX — Season 3 Final",
    note: "Entry fee for Free Fire MAX — Season 3 Final",
    createdAt: new Date(Date.now() - 50 * 3600 * 1000).toISOString(),
  },
  {
    id: "tx3",
    userId: "u1",
    walletId: "w1",
    type: "deposit",
    walletType: "main",
    amount: 1000,
    balanceBefore: 349,
    balanceAfter: 1349,
    status: "success",
    reference: "TXN_DEP_001",
    note: "SpacePay UPI deposit · UTR: 7823419",
    createdAt: new Date(Date.now() - 52 * 3600 * 1000).toISOString(),
  },
  {
    id: "tx4",
    userId: "u1",
    walletId: "w1",
    type: "withdrawal",
    walletType: "winning",
    amount: -3000,
    balanceBefore: 5780,
    balanceAfter: 2780,
    status: "success",
    reference: "TXN_WD_001",
    note: "Withdrawal to arjun@okhdfcbank · UPI",
    createdAt: new Date(Date.now() - 72 * 3600 * 1000).toISOString(),
  },
  {
    id: "tx5",
    userId: "u1",
    walletId: "w1",
    type: "prize",
    walletType: "winning",
    amount: 800,
    balanceBefore: 4980,
    balanceAfter: 5780,
    status: "success",
    reference: "TXN_PRIZE_T23",
    tournamentId: "t23",
    tournamentName: "BGMI Predator Cup",
    note: "Won Rank #3 in BGMI Predator Cup",
    createdAt: new Date(Date.now() - 96 * 3600 * 1000).toISOString(),
  },
  {
    id: "tx6",
    userId: "u1",
    walletId: "w1",
    type: "bonus",
    walletType: "bonus",
    amount: 50,
    balanceBefore: 0,
    balanceAfter: 50,
    status: "success",
    reference: "TXN_BONUS_001",
    note: "Welcome bonus credited",
    createdAt: new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: "tx7",
    userId: "u1",
    walletId: "w1",
    type: "referral",
    walletType: "bonus",
    amount: 50,
    balanceBefore: 50,
    balanceAfter: 100,
    status: "success",
    reference: "TXN_REF_001",
    note: "Referral bonus · Friend made first deposit",
    createdAt: new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: "tx8",
    userId: "u1",
    walletId: "w1",
    type: "entry_fee",
    walletType: "bonus",
    amount: -50,
    balanceBefore: 100,
    balanceAfter: 50,
    status: "success",
    reference: "TXN_ENTRY_T18",
    tournamentId: "t18",
    tournamentName: "Free Fire MAX Late Night Lobby",
    note: "Entry fee for Free Fire MAX Late Night Lobby (paid from bonus wallet)",
    createdAt: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
  },
];

// ============================================================
// BANNERS
// ============================================================
export const INITIAL_BANNERS: Banner[] = [
  {
    id: "b1",
    type: "promo",
    title: "Diwali Dhamaka — Win ₹5,00,000 Prize Pool",
    subtitle: "Special weekend tournaments across all games. Join now before slots fill!",
    ctaText: "Browse Tournaments",
    ctaAction: "navigate:tournaments",
    targetScreen: "all",
    targetRole: "all",
    isDismissible: true,
    isActive: true,
    priority: 9,
    expiresAt: new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 6 * 3600 * 1000).toISOString(),
    impressionCount: 12450,
    clickCount: 1820,
  },
  {
    id: "b2",
    type: "info",
    title: "Free Fire MAX Pro League Season 4 is LIVE",
    subtitle: "100 players · ₹9,000 prize pool · Watch the action unfold",
    ctaText: "View Tournament",
    ctaAction: "navigate:tournament:t1",
    targetScreen: "home",
    targetRole: "all",
    isDismissible: true,
    isActive: true,
    priority: 8,
    createdAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    impressionCount: 3210,
    clickCount: 412,
  },
  {
    id: "b3",
    type: "warning",
    title: "Scheduled Maintenance Tonight",
    subtitle: "Service may be interrupted on Sun 2AM-4AM IST for system upgrades.",
    targetScreen: "all",
    targetRole: "all",
    isDismissible: true,
    isActive: true,
    priority: 5,
    createdAt: new Date(Date.now() - 12 * 3600 * 1000).toISOString(),
    impressionCount: 8920,
    clickCount: 89,
  },
];

// ============================================================
// LEADERBOARD
// ============================================================
export const GLOBAL_LEADERBOARD: LeaderboardEntry[] = [
  { userId: "lu1", name: "Phoenix_AK", score: 9840, rank: 1, wins: 47, losses: 12, totalPrizesWon: 184500 },
  { userId: "lu2", name: "GhostSniper", score: 9520, rank: 2, wins: 41, losses: 15, totalPrizesWon: 162000 },
  { userId: "lu3", name: "VenomX", score: 9180, rank: 3, wins: 39, losses: 18, totalPrizesWon: 148500 },
  { userId: "lu4", name: "ShadowQueen", score: 8740, rank: 4, wins: 35, losses: 21, totalPrizesWon: 132000 },
  { userId: "lu5", name: "DragonSlayer", score: 8520, rank: 5, wins: 33, losses: 22, totalPrizesWon: 124500 },
  { userId: "lu6", name: "NoobMaster69", score: 8210, rank: 6, wins: 31, losses: 24, totalPrizesWon: 118000 },
  { userId: "lu7", name: "AcePilot", score: 7980, rank: 7, wins: 30, losses: 25, totalPrizesWon: 109500 },
  { userId: "lu8", name: "IronWolf", score: 7720, rank: 8, wins: 28, losses: 27, totalPrizesWon: 102000 },
  { userId: "lu9", name: "CrimsonArrow", score: 7510, rank: 9, wins: 27, losses: 28, totalPrizesWon: 94500 },
  { userId: "lu10", name: "NightOwl", score: 7290, rank: 10, wins: 26, losses: 29, totalPrizesWon: 87000 },
  { userId: "lu11", name: "ThunderBolt", score: 7020, rank: 11, wins: 25, losses: 30, totalPrizesWon: 79500 },
  { userId: "lu12", name: "FrostBlade", score: 6810, rank: 12, wins: 24, losses: 31, totalPrizesWon: 72000 },
  { userId: "lu13", name: "MysticRider", score: 6540, rank: 13, wins: 23, losses: 32, totalPrizesWon: 64500 },
  { userId: "lu14", name: "SilverFox", score: 6320, rank: 14, wins: 22, losses: 33, totalPrizesWon: 57000 },
  { userId: "u1", name: "Arjun Sharma", score: 6120, rank: 15, wins: 9, losses: 38, totalPrizesWon: 18450, isCurrentUser: true },
  { userId: "lu15", name: "BlazeRunner", score: 5910, rank: 16, wins: 21, losses: 34, totalPrizesWon: 49500 },
  { userId: "lu16", name: "StormBringer", score: 5680, rank: 17, wins: 20, losses: 35, totalPrizesWon: 42000 },
  { userId: "lu17", name: "EmeraldTiger", score: 5410, rank: 18, wins: 19, losses: 36, totalPrizesWon: 34500 },
  { userId: "lu18", name: "RapidFire", score: 5180, rank: 19, wins: 18, losses: 37, totalPrizesWon: 27000 },
  { userId: "lu19", name: "MidnightStar", score: 4920, rank: 20, wins: 17, losses: 38, totalPrizesWon: 19500 },
];

// ============================================================
// NOTIFICATIONS
// ============================================================
export const NOTIFICATIONS: NotificationItem[] = [
  {
    id: "n1",
    userId: "u1",
    type: "tournament",
    title: "Tournament Starting Soon",
    body: "Free Fire MAX Late Night Lobby starts in 30 minutes. Get ready!",
    isRead: false,
    createdAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
  },
  {
    id: "n2",
    userId: "u1",
    type: "wallet",
    title: "Prize Credited",
    body: "₹1,500 credited to your Winning Wallet for Rank #1 in Free Fire MAX — Season 3 Final.",
    isRead: false,
    createdAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
  },
  {
    id: "n3",
    userId: "u1",
    type: "withdrawal",
    title: "Withdrawal Processed",
    body: "₹3,000 successfully withdrawn to arjun@okhdfcbank via UPI.",
    isRead: true,
    createdAt: new Date(Date.now() - 72 * 3600 * 1000).toISOString(),
  },
  {
    id: "n4",
    userId: "u1",
    type: "system",
    title: "Welcome Bonus Credited",
    body: "₹50 bonus added to your Bonus Wallet. Use it to join your first tournament!",
    isRead: true,
    createdAt: new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString(),
  },
];

// ============================================================
// ADMIN — Dashboard metrics + users + withdrawals
// ============================================================
export const ADMIN_METRICS = {
  totalUsers: 48250,
  usersToday: 312,
  totalRevenue: 1284500,
  revenueToday: 18420,
  activeTournaments: 14,
  completedTournaments: 5842,
  pendingWithdrawals: 23,
  pendingWithdrawalsAmount: 84500,
  activeBanners: 3,
  newUsersThisWeek: 1840,
};

export const ADMIN_USERS_LIST = [
  { id: "u1", name: "Arjun Sharma", email: "arjun.sharma@gmail.com", phone: "9876543210", kycStatus: "approved" as const, isBanned: false, isFrozen: false, joinedAt: new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString(), mainBalance: 1250, bonusBalance: 50, winningBalance: 4280, tournaments: 47,
    kycDetails: { status: "approved" as const, panNumber: "ABCDE1234F", aadhaarNumber: "XXXX-XXXX-1234", fullName: "Arjun Sharma", dateOfBirth: "1995-08-15", bankAccountNumber: "12345678901", ifscCode: "HDFC0001234", bankName: "HDFC Bank", upiId: "arjun@okhdfcbank", submittedAt: new Date(Date.now() - 89 * 24 * 3600 * 1000).toISOString(), approvedAt: new Date(Date.now() - 88 * 24 * 3600 * 1000).toISOString() } },
  { id: "u2", name: "Priya Patel", email: "priya.patel@yahoo.com", phone: "9876512345", kycStatus: "approved" as const, isBanned: false, isFrozen: false, joinedAt: new Date(Date.now() - 60 * 24 * 3600 * 1000).toISOString(), mainBalance: 450, bonusBalance: 0, winningBalance: 9800, tournaments: 102,
    kycDetails: { status: "approved" as const, panNumber: "FGHIJ5678K", aadhaarNumber: "XXXX-XXXX-5678", fullName: "Priya Patel", dateOfBirth: "1997-03-22", bankAccountNumber: "98765432101", ifscCode: "AXIS0001234", bankName: "Axis Bank", upiId: "priya@okaxis", submittedAt: new Date(Date.now() - 59 * 24 * 3600 * 1000).toISOString(), approvedAt: new Date(Date.now() - 58 * 24 * 3600 * 1000).toISOString() } },
  { id: "u3", name: "Rahul Verma", email: "rahul.verma@outlook.com", phone: "9876509876", kycStatus: "pending" as const, isBanned: false, isFrozen: false, joinedAt: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString(), mainBalance: 100, bonusBalance: 0, winningBalance: 0, tournaments: 2,
    kycDetails: { status: "pending" as const, panNumber: "PQRSX9999Y", aadhaarNumber: "901234567890", fullName: "Rahul Verma", dateOfBirth: "2000-11-10", bankAccountNumber: "55556666778", ifscCode: "SBIN0005678", bankName: "State Bank of India", upiId: "rahul@oksbi", submittedAt: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString() } },
  { id: "u4", name: "Sneha Reddy", email: "sneha.reddy@gmail.com", phone: "9876598765", kycStatus: "approved" as const, isBanned: false, isFrozen: false, joinedAt: new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString(), mainBalance: 2400, bonusBalance: 25, winningBalance: 15600, tournaments: 78,
    kycDetails: { status: "approved" as const, panNumber: "LMNOP3456Q", aadhaarNumber: "XXXX-XXXX-3456", fullName: "Sneha Reddy", dateOfBirth: "1993-07-19", bankAccountNumber: "11112222333", ifscCode: "HDFC0005678", bankName: "HDFC Bank", upiId: "sneha@okhdfcbank", submittedAt: new Date(Date.now() - 29 * 24 * 3600 * 1000).toISOString(), approvedAt: new Date(Date.now() - 28 * 24 * 3600 * 1000).toISOString() } },
  { id: "u5", name: "Vikram Singh", email: "vikram.singh@gmail.com", phone: "9876543211", kycStatus: "rejected" as const, isBanned: true, isFrozen: true, joinedAt: new Date(Date.now() - 120 * 24 * 3600 * 1000).toISOString(), mainBalance: 0, bonusBalance: 0, winningBalance: 0, tournaments: 0,
    kycDetails: { status: "rejected" as const, panNumber: "VKMRS1234Z", aadhaarNumber: "XXXX-XXXX-0000", fullName: "Vikram Singh", dateOfBirth: "1990-01-01", bankAccountNumber: "00000000000", ifscCode: "FAKE0000000", bankName: "Fake Bank", upiId: "vikram@fake", submittedAt: new Date(Date.now() - 100 * 24 * 3600 * 1000).toISOString(), rejectionReason: "Document mismatch — PAN name doesn't match bank account holder. Suspected fake documents." } },
  { id: "u6", name: "Ananya Gupta", email: "ananya.gupta@gmail.com", phone: "9876543299", kycStatus: "approved" as const, isBanned: false, isFrozen: false, joinedAt: new Date(Date.now() - 15 * 24 * 3600 * 1000).toISOString(), mainBalance: 800, bonusBalance: 0, winningBalance: 2400, tournaments: 18,
    kycDetails: { status: "approved" as const, panNumber: "ANAG1234G", aadhaarNumber: "XXXX-XXXX-4567", fullName: "Ananya Gupta", dateOfBirth: "1998-04-25", bankAccountNumber: "99998888777", ifscCode: "ICIC0001234", bankName: "ICICI Bank", upiId: "ananya@okicici", submittedAt: new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString(), approvedAt: new Date(Date.now() - 13 * 24 * 3600 * 1000).toISOString() } },
  { id: "u7", name: "Karan Malhotra", email: "karan.malhotra@gmail.com", phone: "9876511111", kycStatus: "pending" as const, isBanned: false, isFrozen: false, joinedAt: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(), mainBalance: 50, bonusBalance: 0, winningBalance: 0, tournaments: 1,
    kycDetails: { status: "pending" as const, panNumber: "KRMH5678M", aadhaarNumber: "XXXX-XXXX-8910", fullName: "Karan Malhotra", dateOfBirth: "1999-12-05", bankAccountNumber: "44445555666", ifscCode: "KOTK0001234", bankName: "Kotak Mahindra Bank", upiId: "karan@okkotak", submittedAt: new Date(Date.now() - 1 * 24 * 3600 * 1000).toISOString() } },
  { id: "u8", name: "Meera Iyer", email: "meera.iyer@gmail.com", phone: "9876522222", kycStatus: "approved" as const, isBanned: false, isFrozen: false, joinedAt: new Date(Date.now() - 45 * 24 * 3600 * 1000).toISOString(), mainBalance: 1500, bonusBalance: 75, winningBalance: 6800, tournaments: 54,
    kycDetails: { status: "approved" as const, panNumber: "MEER9012I", aadhaarNumber: "XXXX-XXXX-6789", fullName: "Meera Iyer", dateOfBirth: "1994-09-30", bankAccountNumber: "77776666555", ifscCode: "ICIC0005678", bankName: "ICICI Bank", upiId: "meera@okicici", submittedAt: new Date(Date.now() - 44 * 24 * 3600 * 1000).toISOString(), approvedAt: new Date(Date.now() - 43 * 24 * 3600 * 1000).toISOString() } },
];

export const ADMIN_WITHDRAWALS: WithdrawRequest[] = [
  { id: "wd1", userId: "u2", amount: 5000, walletType: "winning", upiId: "priya@okaxis", accountName: "Priya Patel", status: "pending", requestedAt: new Date(Date.now() - 30 * 60 * 1000).toISOString() },
  { id: "wd2", userId: "u4", amount: 12000, walletType: "winning", upiId: "sneha@okhdfcbank", accountName: "Sneha Reddy", status: "pending", requestedAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString() },
  { id: "wd3", userId: "u8", amount: 3500, walletType: "winning", upiId: "meera@okicici", accountName: "Meera Iyer", status: "pending", requestedAt: new Date(Date.now() - 4 * 3600 * 1000).toISOString() },
  { id: "wd4", userId: "u6", amount: 1500, walletType: "winning", upiId: "ananya@okaxis", accountName: "Ananya Gupta", status: "pending", requestedAt: new Date(Date.now() - 6 * 3600 * 1000).toISOString() },
  { id: "wd5", userId: "u1", amount: 3000, walletType: "winning", upiId: "arjun@okhdfcbank", accountName: "Arjun Sharma", status: "completed", requestedAt: new Date(Date.now() - 72 * 3600 * 1000).toISOString() },
];

// 30-day revenue chart data
export const REVENUE_CHART_DATA = Array.from({ length: 30 }, (_, i) => {
  const day = i + 1;
  const base = 35000 + Math.sin(i / 3) * 8000 + i * 600;
  return {
    day: `D${day}`,
    revenue: Math.round(base + Math.random() * 5000),
    deposits: Math.round(base * 1.4 + Math.random() * 7000),
  };
});

// Activity feed
export const ADMIN_ACTIVITY_FEED = [
  { id: "a1", type: "user", text: "New user Karan Malhotra registered", time: new Date(Date.now() - 5 * 60 * 1000).toISOString() },
  { id: "a2", type: "tournament", text: "Free Fire MAX Pro League Season 4 went LIVE", time: new Date(Date.now() - 30 * 60 * 1000).toISOString() },
  { id: "a3", type: "withdrawal", text: "Withdrawal of ₹3,000 processed for Arjun Sharma", time: new Date(Date.now() - 2 * 3600 * 1000).toISOString() },
  { id: "a4", type: "user", text: "Sneha Reddy completed KYC verification", time: new Date(Date.now() - 3 * 3600 * 1000).toISOString() },
  { id: "a5", type: "tournament", text: "Free Fire World Cup Qualifier completed", time: new Date(Date.now() - 72 * 3600 * 1000).toISOString() },
];

// Tournament winners for completed tournaments (mock for results UI)
export const COMPLETED_WINNERS: Record<string, Participant[]> = {
  t20: [
    { id: "p1", userId: "u1", userName: "Arjun Sharma", tournamentId: "t20", status: "winner", rank: 1, prizeWon: 4500, joinedAt: "" },
    { id: "p2", userId: "lu1", userName: "Phoenix_AK", tournamentId: "t20", status: "winner", rank: 2, prizeWon: 2250, joinedAt: "" },
    { id: "p3", userId: "lu2", userName: "GhostSniper", tournamentId: "t20", status: "winner", rank: 3, prizeWon: 1080, joinedAt: "" },
  ],
  t21: [
    { id: "p4", userId: "lu3", userName: "VenomX", tournamentId: "t21", status: "winner", rank: 1, prizeWon: 1100, joinedAt: "" },
    { id: "p5", userId: "lu4", userName: "ShadowQueen", tournamentId: "t21", status: "winner", rank: 2, prizeWon: 550, joinedAt: "" },
    { id: "p6", userId: "lu5", userName: "DragonSlayer", tournamentId: "t21", status: "winner", rank: 3, prizeWon: 264, joinedAt: "" },
  ],
};

// Quick alert presets for admin banner composer
export const QUICK_ALERT_PRESETS = [
  { id: "qa1", label: "Server Maintenance", type: "warning" as const, title: "Scheduled Maintenance", subtitle: "Service may be intermittent tonight 2AM-4AM IST.", priority: 7 },
  { id: "qa2", label: "New Tournament Live", type: "info" as const, title: "New Tournament Just Went Live", subtitle: "Slots filling fast — join now!", priority: 8 },
  { id: "qa3", label: "Big Prize Pool", type: "promo" as const, title: "Mega Prize Pool Tournament", subtitle: "₹1,00,000 up for grabs this weekend.", priority: 9 },
  { id: "qa4", label: "Withdrawal Delay", type: "warning" as const, title: "Withdrawal Processing Delay", subtitle: "Banking partner issue — withdrawals may take 6-12 hours.", priority: 6 },
  { id: "qa5", label: "Fraud Alert", type: "critical" as const, title: "Anti-Cheat Action Taken", subtitle: "Multiple accounts banned for fair-play violations.", priority: 10 },
  { id: "qa6", label: "Bonus Cashback", type: "success" as const, title: "Weekend Cashback Active", subtitle: "Get 10% bonus on every deposit this weekend.", priority: 7 },
  { id: "qa7", label: "System Outage Resolved", type: "success" as const, title: "All Systems Operational", subtitle: "Earlier issues have been resolved. Happy gaming!", priority: 5 },
  { id: "qa8", label: "Tournament Cancelled", type: "critical" as const, title: "Tournament Cancelled", subtitle: "Refunds have been processed to all participants.", priority: 10 },
];

// ============================================================
// SUPER ADMIN — Fraud Alerts
// ============================================================
export const FRAUD_ALERTS = [
  {
    id: "f1",
    userId: "u5",
    userName: "Vikram Singh",
    type: "multiple_accounts" as const,
    description: "User created 4 accounts from same device IP (103.21.45.12) within 24 hours. Suspected multi-accounting to abuse referral bonus.",
    severity: "high" as const,
    amount: 200,
    detectedAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
    status: "open" as const,
  },
  {
    id: "f2",
    userId: "u3",
    userName: "Rahul Verma",
    type: "unusual_deposit" as const,
    description: "User deposited ₹50,000 within 1 hour via 5 separate UPI transactions — exceeds typical user pattern by 12x.",
    severity: "medium" as const,
    amount: 50000,
    detectedAt: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
    status: "investigating" as const,
  },
  {
    id: "f3",
    userId: "u7",
    userName: "Karan Malhotra",
    type: "withdrawal_pattern" as const,
    description: "User attempted 5 withdrawals to 5 different UPI IDs within 24 hours — possible money mule activity.",
    severity: "critical" as const,
    amount: 25000,
    detectedAt: new Date(Date.now() - 8 * 3600 * 1000).toISOString(),
    status: "open" as const,
  },
  {
    id: "f4",
    userId: "lu5",
    userName: "DragonSlayer",
    type: "match_fixing" as const,
    description: "Tournament t23 — player intentionally lost Round 4 match after large bets placed on opponent via third-party platform.",
    severity: "high" as const,
    detectedAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
    status: "investigating" as const,
  },
  {
    id: "f5",
    userId: "lu18",
    userName: "RapidFire",
    type: "bot_activity" as const,
    description: "Player registered for 47 tournaments in 12 minutes — inhuman registration speed suggests automated script.",
    severity: "medium" as const,
    detectedAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
    status: "resolved" as const,
  },
  {
    id: "f6",
    userId: "lu11",
    userName: "ThunderBolt",
    type: "multiple_accounts" as const,
    description: "Account shares same KYC document with 2 other users (SilverFox, FrostBlade). Possible account farming.",
    severity: "critical" as const,
    detectedAt: new Date(Date.now() - 72 * 3600 * 1000).toISOString(),
    status: "open" as const,
  },
];

// ============================================================
// SUPER ADMIN — Audit Logs
// ============================================================
export const AUDIT_LOGS = [
  {
    id: "al1",
    adminId: "a1",
    adminName: "TournamentHub Admin",
    action: "CREATE_TOURNAMENT",
    entity: "Tournament",
    entityId: "t5",
    summary: "Created tournament 'Weekend Warrior — Free Fire MAX Squad' with ₹149 entry fee, 100 max participants",
    ip: "13.232.45.12",
    createdAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
  },
  {
    id: "al2",
    adminId: "a1",
    adminName: "TournamentHub Admin",
    action: "BAN_USER",
    entity: "User",
    entityId: "u5",
    summary: "Banned user 'Vikram Singh' — reason: Multiple fake accounts detected",
    ip: "13.232.45.12",
    createdAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
  },
  {
    id: "al3",
    adminId: "a1",
    adminName: "TournamentHub Admin",
    action: "APPROVE_WITHDRAWAL",
    entity: "WithdrawRequest",
    entityId: "wd5",
    summary: "Approved withdrawal of ₹3,000 for Arjun Sharma (arjun@okhdfcbank)",
    ip: "13.232.45.12",
    createdAt: new Date(Date.now() - 72 * 3600 * 1000).toISOString(),
  },
  {
    id: "al4",
    adminId: "a1",
    adminName: "TournamentHub Admin",
    action: "CREATE_BANNER",
    entity: "Banner",
    entityId: "b1",
    summary: "Created promo banner 'Diwali Dhamaka — Win ₹5,00,000 Prize Pool' targeting all screens",
    ip: "13.232.45.12",
    createdAt: new Date(Date.now() - 6 * 3600 * 1000).toISOString(),
  },
  {
    id: "al5",
    adminId: "a1",
    adminName: "TournamentHub Admin",
    action: "WALLET_CREDIT",
    entity: "Wallet",
    entityId: "u4",
    summary: "Credited ₹500 bonus to Sneha Reddy (compensation for tournament delay)",
    ip: "13.232.45.12",
    createdAt: new Date(Date.now() - 12 * 3600 * 1000).toISOString(),
  },
  {
    id: "al6",
    adminId: "a1",
    adminName: "TournamentHub Admin",
    action: "CANCEL_TOURNAMENT",
    entity: "Tournament",
    entityId: "t17",
    summary: "Cancelled 'Ludo King Invitational' — reason: Insufficient registrations. Refunds processed to 2 participants.",
    ip: "13.232.45.12",
    createdAt: new Date(Date.now() - 26 * 3600 * 1000).toISOString(),
  },
  {
    id: "al7",
    adminId: "a1",
    adminName: "TournamentHub Admin",
    action: "UPDATE_SETTINGS",
    entity: "PlatformSettings",
    entityId: "global",
    summary: "Updated default commission rate from 12% to 10%",
    ip: "13.232.45.12",
    createdAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
  },
];

// ============================================================
// SUPER ADMIN — Platform Settings
// ============================================================
export const PLATFORM_SETTINGS = {
  defaultCommissionRate: 0.10,
  minDeposit: 10,
  maxDeposit: 100000,
  minWithdrawal: 100,
  maxWithdrawalDaily: 50000,
  referralBonusAmount: 50,
  autoApproveWithdrawalLimit: 5000,
  payoutMock: true,
};

// ============================================================
// SUPER ADMIN — Admins List
// ============================================================
export const ADMINS_LIST = [
  {
    id: "a1",
    name: "TournamentHub Admin",
    email: "admin@tournamenthub.com",
    role: "superadmin" as const,
    isActive: true,
    permissions: ["*"],
    lastLoginAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 180 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: "a2",
    name: "Priya Operations",
    email: "priya.ops@tournamenthub.com",
    role: "admin" as const,
    isActive: true,
    permissions: ["users", "tournaments", "banners"],
    lastLoginAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: "a3",
    name: "Rahul Support",
    email: "rahul.support@tournamenthub.com",
    role: "admin" as const,
    isActive: true,
    permissions: ["users", "withdrawals"],
    lastLoginAt: new Date(Date.now() - 12 * 3600 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 60 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: "a4",
    name: "Sneha Finance",
    email: "sneha.finance@tournamenthub.com",
    role: "admin" as const,
    isActive: false,
    permissions: ["withdrawals", "transactions"],
    lastLoginAt: new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 120 * 24 * 3600 * 1000).toISOString(),
  },
];

// Revenue split by game (for super admin reports)
export const REVENUE_BY_GAME = GAME_CATEGORIES.map((g, i) => ({
  game: g.name,
  slug: g.slug,
  color: g.primaryColor,
  revenue: Math.round(200000 + Math.random() * 800000 + i * 50000),
  tournaments: g.totalTournaments,
  share: 0,
})).sort((a, b) => b.revenue - a.revenue);
const totalRev = REVENUE_BY_GAME.reduce((s, g) => s + g.revenue, 0);
REVENUE_BY_GAME.forEach((g) => (g.share = Math.round((g.revenue / totalRev) * 100)));

// ============================================================
// ACHIEVEMENTS / BADGES
// ============================================================

export const ACHIEVEMENTS: Achievement[] = [
  // Tournament — participation
  {
    id: "first_blood",
    title: "First Blood",
    description: "Join your first tournament",
    category: "tournament",
    rarity: "common",
    icon: "🎮",
    color: "#10B981",
    maxProgress: 1,
    currentProgress: 1,
    unlockedAt: new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString(),
    xpReward: 50,
  },
  {
    id: "veteran",
    title: "Veteran",
    description: "Play 25 tournaments",
    category: "tournament",
    rarity: "rare",
    icon: "⚔️",
    color: "#3B82F6",
    maxProgress: 25,
    currentProgress: 22,
    xpReward: 200,
  },
  {
    id: "grinder",
    title: "The Grinder",
    description: "Play 100 tournaments",
    category: "tournament",
    rarity: "epic",
    icon: "🔥",
    color: "#F97316",
    maxProgress: 100,
    currentProgress: 47,
    xpReward: 500,
  },
  {
    id: "tournament_machine",
    title: "Tournament Machine",
    description: "Play 500 tournaments",
    category: "tournament",
    rarity: "legendary",
    icon: "👑",
    color: "#F59E0B",
    maxProgress: 500,
    currentProgress: 47,
    xpReward: 2000,
  },

  // Tournament — winning
  {
    id: "first_win",
    title: "Champion",
    description: "Win your first tournament",
    category: "tournament",
    rarity: "common",
    icon: "🏆",
    color: "#F59E0B",
    maxProgress: 1,
    currentProgress: 1,
    unlockedAt: new Date(Date.now() - 60 * 24 * 3600 * 1000).toISOString(),
    xpReward: 100,
  },
  {
    id: "hat_trick",
    title: "Hat Trick Hero",
    description: "Win 3 tournaments",
    category: "tournament",
    rarity: "rare",
    icon: "🎯",
    color: "#7C3AED",
    maxProgress: 3,
    currentProgress: 3,
    unlockedAt: new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString(),
    xpReward: 300,
  },
  {
    id: "win_streak_5",
    title: "Unstoppable",
    description: "Win 5 tournaments in a row",
    category: "streak",
    rarity: "epic",
    icon: "⚡",
    color: "#EF4444",
    maxProgress: 5,
    currentProgress: 2,
    xpReward: 750,
  },
  {
    id: "dominator",
    title: "The Dominator",
    description: "Win 25 tournaments total",
    category: "tournament",
    rarity: "legendary",
    icon: "💎",
    color: "#9B59B6",
    maxProgress: 25,
    currentProgress: 9,
    xpReward: 1500,
  },

  // Wallet
  {
    id: "first_deposit",
    title: "Loaded",
    description: "Make your first deposit",
    category: "wallet",
    rarity: "common",
    icon: "💰",
    color: "#10B981",
    maxProgress: 1,
    currentProgress: 1,
    unlockedAt: new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString(),
    xpReward: 50,
  },
  {
    id: "high_roller",
    title: "High Roller",
    description: "Deposit ₹10,000 cumulative",
    category: "wallet",
    rarity: "rare",
    icon: "💸",
    color: "#F59E0B",
    maxProgress: 10000,
    currentProgress: 8000,
    xpReward: 250,
  },
  {
    id: "whale",
    title: "Whale",
    description: "Deposit ₹1,00,000 cumulative",
    category: "wallet",
    rarity: "legendary",
    icon: "🐋",
    color: "#3B82F6",
    maxProgress: 100000,
    currentProgress: 8000,
    xpReward: 2000,
  },
  {
    id: "first_withdrawal",
    title: "Cashing Out",
    description: "Complete your first withdrawal",
    category: "wallet",
    rarity: "common",
    icon: "🏦",
    color: "#10B981",
    maxProgress: 1,
    currentProgress: 1,
    unlockedAt: new Date(Date.now() - 72 * 3600 * 1000).toISOString(),
    xpReward: 75,
  },
  {
    id: "big_winner",
    title: "Big Winner",
    description: "Win ₹10,000 in prizes total",
    category: "wallet",
    rarity: "rare",
    icon: "🎊",
    color: "#F59E0B",
    maxProgress: 10000,
    currentProgress: 18450,
    unlockedAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
    xpReward: 400,
  },

  // Social / Referral
  {
    id: "first_referral",
    title: "Connector",
    description: "Refer your first friend",
    category: "social",
    rarity: "common",
    icon: "🤝",
    color: "#7C3AED",
    maxProgress: 1,
    currentProgress: 1,
    unlockedAt: new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString(),
    xpReward: 100,
  },
  {
    id: "influencer",
    title: "Influencer",
    description: "Refer 10 friends",
    category: "social",
    rarity: "rare",
    icon: "🌟",
    color: "#F59E0B",
    maxProgress: 10,
    currentProgress: 3,
    xpReward: 500,
  },
  {
    id: "ambassador",
    title: "Brand Ambassador",
    description: "Refer 50 friends",
    category: "social",
    rarity: "legendary",
    icon: "👑",
    color: "#9B59B6",
    maxProgress: 50,
    currentProgress: 3,
    xpReward: 2500,
  },

  // Streaks
  {
    id: "daily_7",
    title: "Week Warrior",
    description: "Log in 7 days in a row",
    category: "streak",
    rarity: "common",
    icon: "📅",
    color: "#10B981",
    maxProgress: 7,
    currentProgress: 5,
    xpReward: 100,
  },
  {
    id: "daily_30",
    title: "Month Master",
    description: "Log in 30 days in a row",
    category: "streak",
    rarity: "epic",
    icon: "🗓️",
    color: "#7C3AED",
    maxProgress: 30,
    currentProgress: 12,
    xpReward: 750,
  },

  // Special (secret until unlocked)
  {
    id: "dark_horse",
    title: "???",
    description: "Hidden achievement — keep playing to discover",
    category: "special",
    rarity: "legendary",
    icon: "❓",
    color: "#64748B",
    maxProgress: 1,
    currentProgress: 0,
    xpReward: 1000,
    isSecret: true,
  },
  {
    id: "comeback_king",
    title: "???",
    description: "Hidden achievement — keep playing to discover",
    category: "special",
    rarity: "epic",
    icon: "❓",
    color: "#64748B",
    maxProgress: 1,
    currentProgress: 0,
    xpReward: 600,
    isSecret: true,
  },
];

// User XP/Level — derived from unlocked achievements
export function computeUserLevel(achievements: Achievement[]): {
  level: number;
  totalXp: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPercent: number;
} {
  const totalXp = achievements
    .filter((a) => a.unlockedAt)
    .reduce((sum, a) => sum + a.xpReward, 0);
  // Level curve: each level requires 500 + level*100 XP
  // Level 1: 500, Level 2: 600, Level 3: 700, ...
  let level = 1;
  let remaining = totalXp;
  let neededForCurrent = 500;
  while (remaining >= neededForCurrent) {
    remaining -= neededForCurrent;
    level++;
    neededForCurrent = 500 + (level - 1) * 100;
  }
  const nextLevelXp = neededForCurrent;
  const progressPercent = Math.round((remaining / nextLevelXp) * 100);
  return {
    level,
    totalXp,
    currentLevelXp: remaining,
    nextLevelXp,
    progressPercent,
  };
}

// ============================================================
// PROFILE CUSTOMIZATION
// ============================================================
export const DEFAULT_PROFILE_CUSTOMIZATION: ProfileCustomization = {
  bio: "Competitive gamer from Mumbai. Free Fire MAX specialist. Always grinding for that #1 spot! 🔥",
  country: "India",
  favoriteGames: ["free-fire-max", "bgmi", "ludo-king"],
  avatarEmoji: "🎮",
  avatarColor: "#7C3AED",
  bannerColor: "#7C3AED",
  socialLinks: {
    youtube: "https://youtube.com/@arjun_gaming",
    instagram: "https://instagram.com/arjun_gaming",
    discord: "arjun_gaming#1234",
  },
  gamingId: "ARJUN_FF_MAX",
  gamingPlatform: "mobile",
  skillLevel: "pro",
};

export const AVATAR_EMOJIS = ["🎮", "🔥", "🎯", "🏆", "👑", "⚔️", "🛡️", "🎲", "👾", "🤖", "🐺", "🦅", "🐯", "🐉", "💎", "⚡"];
export const AVATAR_COLORS = ["#7C3AED", "#FF6B35", "#FFD700", "#E74C3C", "#10B981", "#3B82F6", "#9B59B6", "#F97316"];
export const BANNER_COLORS = ["#7C3AED", "#FF6B35", "#FFD700", "#E74C3C", "#10B981", "#3B82F6", "#9B59B6", "#1E90FF"];
export const COUNTRIES = ["India", "Bangladesh", "Pakistan", "Nepal", "Sri Lanka", "Indonesia", "Philippines", "Other"];
export const SKILL_LEVELS = [
  { value: "beginner", label: "Beginner", icon: "🌱", color: "#10B981" },
  { value: "intermediate", label: "Intermediate", icon: "⚡", color: "#3B82F6" },
  { value: "pro", label: "Pro", icon: "🔥", color: "#F59E0B" },
  { value: "legend", label: "Legend", icon: "👑", color: "#9B59B6" },
] as const;

// ============================================================
// DAILY CHALLENGES / QUESTS
// ============================================================
export const DAILY_CHALLENGES: DailyChallenge[] = [
  {
    id: "dc-1",
    title: "First Match of the Day",
    description: "Join 1 match today",
    type: "join_matches",
    target: 1,
    currentProgress: 0,
    rewardXp: 50,
    rewardBonus: 0.25,
    status: "not_started",
    expiresAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    icon: "🎮",
    color: "#7C3AED",
  },
  {
    id: "dc-2",
    title: "Match Marathon",
    description: "Join 3 matches today",
    type: "join_matches",
    target: 3,
    currentProgress: 0,
    rewardXp: 150,
    rewardBonus: 0.75,
    status: "not_started",
    expiresAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    icon: "🏃",
    color: "#F97316",
  },
  {
    id: "dc-3",
    title: "Sharpshooter",
    description: "Get 10 kills across all matches today",
    type: "kill",
    target: 10,
    currentProgress: 0,
    rewardXp: 200,
    rewardBonus: 0.25,
    status: "not_started",
    expiresAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    icon: "🎯",
    color: "#EF4444",
  },
  {
    id: "dc-4",
    title: "Champion's Path",
    description: "Win 1 match today",
    type: "win_matches",
    target: 1,
    currentProgress: 0,
    rewardXp: 300,
    rewardBonus: 0.25,
    status: "not_started",
    expiresAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    icon: "🏆",
    color: "#F59E0B",
  },
  {
    id: "dc-5",
    title: "High Roller",
    description: "Deposit ₹15 or more today",
    type: "deposit",
    target: 15,
    currentProgress: 0,
    rewardXp: 100,
    rewardBonus: 0.25,
    status: "not_started",
    expiresAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    icon: "💰",
    color: "#10B981",
  },
  {
    id: "dc-6",
    title: "Big Spender",
    description: "Spend ₹6 on entry fees today",
    type: "spend",
    target: 6,
    currentProgress: 0,
    rewardXp: 100,
    rewardBonus: 0.25,
    status: "not_started",
    expiresAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    icon: "💸",
    color: "#3B82F6",
  },
  {
    id: "dc-7",
    title: "Social Butterfly",
    description: "Refer 1 friend today",
    type: "refer",
    target: 1,
    currentProgress: 0,
    rewardXp: 200,
    rewardBonus: 0.25,
    status: "not_started",
    expiresAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    icon: "🤝",
    color: "#9B59B6",
  },
  {
    id: "dc-8",
    title: "Daily Devotion",
    description: "Log in 3 days in a row",
    type: "login_streak",
    target: 3,
    currentProgress: 2,
    rewardXp: 150,
    rewardBonus: 0.25,
    status: "in_progress",
    expiresAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    icon: "📅",
    color: "#1E90FF",
  },
];
