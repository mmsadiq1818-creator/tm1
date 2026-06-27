// TournamentHub Pro — Type Definitions

export type GameCategoryType =
  | "battle_royale"
  | "moba"
  | "strategy"
  | "fps"
  | "sports"
  | "cricket"
  | "casual";

export type Platform = "mobile" | "pc" | "both";

export interface GameCategory {
  id: string;
  name: string;
  slug: string;
  category: GameCategoryType;
  description: string;
  iconUrl: string;
  primaryColor: string;
  accentColor: string;
  isActive: boolean;
  isFeatured: boolean;
  totalTournaments: number;
  activeTournaments: number;
  totalPrizesDistributed: number;
  sortOrder: number;
  platform: Platform;
}

export type TournamentStatus =
  | "draft"
  | "registration_open"
  | "registration_closed"
  | "live"
  | "completed"
  | "cancelled";

export type TournamentType =
  | "single_elimination"
  | "double_elimination"
  | "league"
  | "round_robin";

export interface PrizeTier {
  rank: number;
  amount: number;
  percentage: number;
}

export interface Tournament {
  id: string;
  name: string;
  game: string;
  gameSlug: string;
  gameCategoryId: string;
  gameIcon: string;
  gamePrimaryColor: string;
  bannerUrl?: string;
  description: string;
  rules: string;
  entryFee: number;
  prizePool: number;
  commissionRate: number;
  prizeDistribution: PrizeTier[];
  type: TournamentType;
  maxParticipants: number;
  currentParticipants: number;
  winnerCount: number;
  status: TournamentStatus;
  startTime: string; // ISO string
  endTime: string;
  registrationCloseTime: string;
  cancelReason?: string;
  createdAt: string;
}

export type WalletType = "main" | "bonus" | "winning";

export interface Wallet {
  userId: string;
  mainBalance: number;
  bonusBalance: number;
  winningBalance: number;
  isFrozen: boolean;
  totalDeposited: number;
  totalWithdrawn: number;
  totalWon: number;
}

export type TransactionType =
  | "deposit"
  | "withdrawal"
  | "entry_fee"
  | "prize"
  | "refund"
  | "bonus"
  | "referral"
  | "admin_credit"
  | "admin_debit";

export type TransactionStatus = "success" | "failed" | "pending" | "reversed";

export interface Transaction {
  id: string;
  userId: string;
  walletId: string;
  type: TransactionType;
  walletType: WalletType;
  amount: number; // positive=credit, negative=debit
  balanceBefore: number;
  balanceAfter: number;
  status: TransactionStatus;
  reference: string;
  tournamentId?: string;
  tournamentName?: string;
  note?: string;
  createdAt: string;
}

export type BannerType = "critical" | "warning" | "info" | "success" | "promo";
export type TargetScreen = "all" | "home" | "wallet" | "tournaments" | "profile";
export type TargetRole = "all" | "user" | "admin";

export interface Banner {
  id: string;
  type: BannerType;
  title: string;
  subtitle?: string;
  ctaText?: string;
  ctaAction?: string;
  targetScreen: TargetScreen;
  targetRole: TargetRole;
  isDismissible: boolean;
  isActive: boolean;
  priority: number;
  expiresAt?: string;
  createdAt: string;
  dismissedByMe?: boolean;
  impressionCount: number;
  clickCount: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar?: string;
  referralCode: string;
  referredBy?: string;
  role: "user" | "admin" | "superadmin";
  isBanned: boolean;
  kycStatus: KycStatus;
  kycDetails?: KycDetails;
  tournamentsPlayed: number;
  tournamentsWon: number;
  totalEarnings: number;
  createdAt: string;
}

export interface LeaderboardEntry {
  userId: string;
  name: string;
  avatar?: string;
  score: number;
  rank: number;
  wins: number;
  losses: number;
  totalPrizesWon: number;
  isCurrentUser?: boolean;
}

export interface Participant {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  tournamentId: string;
  status: "registered" | "active" | "eliminated" | "winner";
  rank?: number;
  prizeWon: number;
  joinedAt: string;
}

export interface Match {
  id: string;
  tournamentId: string;
  round: number;
  matchNumber: number;
  player1?: { id: string; name: string };
  player2?: { id: string; name: string };
  player1Score?: number;
  player2Score?: number;
  winner?: string;
  status: "scheduled" | "live" | "completed" | "walkover" | "bye";
  scheduledAt?: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: "wallet" | "tournament" | "match" | "system" | "withdrawal" | "banner" | "achievement" | "referral" | "kyc";
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
  actionLabel?: string;
  actionView?: ViewKey;
  actionParams?: NavParams;
  priority?: "low" | "normal" | "high";
}

// ============================================================
// ACHIEVEMENTS / BADGES
// ============================================================

export type AchievementCategory = "tournament" | "wallet" | "social" | "streak" | "special";
export type AchievementRarity = "common" | "rare" | "epic" | "legendary";

export interface Achievement {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  rarity: AchievementRarity;
  icon: string; // emoji
  color: string;
  /** Progress 0..maxProgress. When progress >= maxProgress, achievement is unlocked. */
  maxProgress: number;
  currentProgress: number;
  unlockedAt?: string;
  /** XP awarded to user's profile level when unlocked */
  xpReward: number;
  /** Optional secret achievement — description hidden until unlocked */
  isSecret?: boolean;
}

export interface UserLevel {
  level: number;
  totalXp: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPercent: number;
}

export interface WithdrawRequest {
  id: string;
  userId: string;
  amount: number;
  walletType: WalletType;
  upiId: string;
  accountName: string;
  status:
    | "pending"
    | "approved"
    | "rejected"
    | "processing"
    | "completed"
    | "failed";
  adminNote?: string;
  requestedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  /** Linked transaction ID — used to find the held-amount transaction for status updates / refunds */
  transactionId?: string;
}

export interface BracketMatch {
  id: string;
  round: number;
  matchNumber: number;
  player1?: { id: string; name: string; isWinner?: boolean };
  player2?: { id: string; name: string; isWinner?: boolean };
  status: "scheduled" | "live" | "completed" | "bye";
  score?: string;
}

export interface Bracket {
  rounds: {
    round: number;
    label: string;
    matches: BracketMatch[];
  }[];
  champion?: { id: string; name: string };
}

/** Double-elimination bracket = winners bracket + losers bracket + grand final */
export interface DoubleElimBracket {
  winners: Bracket;
  losers: Bracket;
  grandFinal?: BracketMatch & { label: string };
  champion?: { id: string; name: string };
}

export interface ChatMessage {
  id: string;
  tournamentId: string;
  userId: string;
  userName: string;
  userAvatarColor: string;
  text: string;
  createdAt: string;
  isSystem?: boolean;
}

export interface FraudAlert {
  id: string;
  userId: string;
  userName: string;
  type: "multiple_accounts" | "unusual_deposit" | "withdrawal_pattern" | "match_fixing" | "bot_activity";
  description: string;
  severity: "low" | "medium" | "high" | "critical";
  amount?: number;
  detectedAt: string;
  status: "open" | "investigating" | "resolved" | "dismissed";
}

export interface AuditLogEntry {
  id: string;
  adminId: string;
  adminName: string;
  action: string;
  entity: string;
  entityId: string;
  summary: string;
  ip: string;
  createdAt: string;
}

export interface PlatformSettings {
  defaultCommissionRate: number;
  minDeposit: number;
  maxDeposit: number;
  minWithdrawal: number;
  maxWithdrawalDaily: number;
  referralBonusAmount: number;
  autoApproveWithdrawalLimit: number;
  payoutMock: boolean;
}

export type ViewKey =
  | "splash"
  | "auth-login"
  | "auth-register"
  | "auth-otp"
  | "home"
  | "games"
  | "game-detail"
  | "game-modes"
  | "game-matches"
  | "tournament-detail"
  | "tournament-bracket"
  | "wallet"
  | "wallet-add"
  | "wallet-qr"
  | "wallet-success"
  | "wallet-withdraw"
  | "leaderboard"
  | "notifications"
  | "profile"
  | "profile-edit"
  | "referral"
  | "settings"
  | "admin-dashboard"
  | "admin-banners"
  | "admin-tournaments"
  | "admin-users"
  | "admin-withdrawals"
  | "admin-super"
  | "admin-webhook"
  | "achievements"
  | "gaming-adda"
  | "my-matches"
  | "match-results"
  | "profile-customize"
  | "daily-challenges"
  | "admin-match-pricing"
  | "rules"
  | "kyc"
  | "support";

export interface NavParams {
  gameSlug?: string;
  tournamentId?: string;
  matchId?: string;
  paymentId?: string;
  amount?: number;
  filter?: string;
  mode?: string;
}

// ============================================================
// GAMING ADDA — Match cards (3 game cards with matches inside)
// ============================================================

export interface GameMatch {
  id: string;
  matchNumber: number;
  title: string; // e.g. "Match #5028"
  mode: "Solo" | "Duo" | "Squad" | "CS 1V1" | "CS 2V2" | "Lone Wolf" | "1V1" | "4P";
  map: string; // e.g. "Bermuda", "Erangel", "Classic"
  entryFee: number;
  prizePool: number;
  perKill: number;
  slotsFilled: number;
  slotsTotal: number;
  startTime: string;
  status: "ongoing" | "upcoming" | "completed";
  /** List of users who joined this match */
  joinedUsers?: { id: string; name: string; avatar?: string; joinedAt: string }[];
  /** Room credentials — generated 5 min before start */
  roomId?: string;
  roomPassword?: string;
  /** Per-kill leaderboard for completed/ongoing matches */
  leaderboard?: MatchLeaderboardEntry[];
}

export interface MatchLeaderboardEntry {
  rank: number;
  playerName: string;
  kills: number;
  prizeWon: number;
  isCurrentUser?: boolean;
}

export interface GameMatchCard {
  id: string;
  gameName: string;
  gameSlug: string;
  icon: string;
  primaryColor: string;
  accentColor: string;
  bannerText: string;
  totalMatches: number;
  matches: GameMatch[];
}

// ============================================================
// PROFILE CUSTOMIZATION
// ============================================================

export interface ProfileCustomization {
  bio: string;
  country: string;
  favoriteGames: string[];
  avatarEmoji: string;
  avatarColor: string;
  bannerColor: string;
  socialLinks: {
    youtube?: string;
    instagram?: string;
    discord?: string;
    twitter?: string;
  };
  gamingId: string;
  gamingPlatform: "mobile" | "pc" | "both";
  skillLevel: "beginner" | "intermediate" | "pro" | "legend";
}

// ============================================================
// DAILY CHALLENGES / QUESTS
// ============================================================

export type ChallengeType =
  | "join_matches"
  | "win_matches"
  | "deposit"
  | "spend"
  | "kill"
  | "refer"
  | "login_streak";

export type ChallengeStatus = "not_started" | "in_progress" | "completed" | "claimed";

export interface DailyChallenge {
  id: string;
  title: string;
  description: string;
  type: ChallengeType;
  target: number;
  currentProgress: number;
  rewardXp: number;
  rewardBonus: number; // ₹ bonus credited on claim
  status: ChallengeStatus;
  expiresAt: string;
  icon: string;
  color: string;
}

// ============================================================
// KYC VERIFICATION
// ============================================================

export type KycStatus = "pending" | "approved" | "rejected" | "not_submitted";

export interface KycDetails {
  status: KycStatus;
  panNumber: string;
  aadhaarNumber: string;
  fullName: string;
  dateOfBirth: string;
  bankAccountNumber: string;
  ifscCode: string;
  bankName: string;
  upiId: string;
  submittedAt?: string;
  approvedAt?: string;
  rejectionReason?: string;
}

// Admin-side user record — extends User with wallet balances, KYC details,
// ban/freeze flags, and tournament count (for the admin dashboard user list).
export interface AdminUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  kycStatus: KycStatus;
  kycDetails?: KycDetails;
  isBanned: boolean;
  isFrozen: boolean;
  joinedAt: string;
  mainBalance: number;
  bonusBalance: number;
  winningBalance: number;
  tournaments: number;
}

// ============================================================
// SUPPORT TICKETS
// ============================================================

export type TicketCategory = "payment" | "match" | "cheating" | "withdrawal" | "account" | "other";
export type TicketStatus = "open" | "in_progress" | "resolved" | "closed";

export interface SupportTicket {
  id: string;
  userId: string;
  userName: string;
  category: TicketCategory;
  subject: string;
  description: string;
  status: TicketStatus;
  priority: "low" | "medium" | "high" | "urgent";
  createdAt: string;
  resolvedAt?: string;
  adminResponse?: string;
}

// ============================================================
// PER-KILL REWARD SUBMISSIONS
// Users submit kill count + screenshot after a match.
// Admin reviews and approves — on approve, system auto-credits
// kills × perKillRate to the user's winning wallet.
// ============================================================

export type KillSubmissionStatus = "pending" | "approved" | "rejected";

export interface KillSubmission {
  id: string;
  matchId: string;
  matchName: string;
  matchTitle: string;
  gameName: string;
  gameSlug: string;
  mode: string;
  map: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  kills: number;
  perKillRate: number; // snapshot of match.perKill at submission time
  rewardAmount: number; // kills × perKillRate
  /** Base64 data URL of in-game stats screenshot */
  imagePreview: string;
  imageName?: string;
  status: KillSubmissionStatus;
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  adminNote?: string;
  /** Wallet the reward was credited to on approval */
  creditedWallet?: WalletType;
  /** Linked transaction ID after approval credit */
  transactionId?: string;
}
