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
  kycStatus: "pending" | "approved" | "rejected";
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
  type: "wallet" | "tournament" | "match" | "system" | "withdrawal" | "banner";
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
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
}

export type ViewKey =
  | "splash"
  | "auth-login"
  | "auth-register"
  | "auth-otp"
  | "home"
  | "games"
  | "game-detail"
  | "tournament-detail"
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
  | "admin-withdrawals";

export interface NavParams {
  gameSlug?: string;
  tournamentId?: string;
  paymentId?: string;
  amount?: number;
  filter?: string;
}
