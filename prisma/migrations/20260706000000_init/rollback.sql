-- =====================================================================
// TournamentHub Pro — Rollback migration for 20260706000000_init
// =====================================================================
//
// This file is NOT executed automatically by `prisma migrate`. It is a
// safety net for production rollbacks: run it manually with `psql` if
// the init migration needs to be reversed.
//
// Usage:
//   psql "$DATABASE_URL" -f prisma/migrations/20260706000000_init/rollback.sql
//
// Order: drop child tables first, then parents, then enums last.
// All DROPs use IF EXISTS so the script is idempotent.
// =====================================================================

BEGIN;

-- Drop child tables (FKs reference parents)
DROP TABLE IF EXISTS "banner_impressions" CASCADE;
DROP TABLE IF EXISTS "banner_clicks" CASCADE;
DROP TABLE IF EXISTS "banner_dismissals" CASCADE;
DROP TABLE IF EXISTS "user_daily_challenges" CASCADE;
DROP TABLE IF EXISTS "user_achievements" CASCADE;
DROP TABLE IF EXISTS "support_tickets" CASCADE;
DROP TABLE IF EXISTS "audit_logs" CASCADE;
DROP TABLE IF EXISTS "fraud_alerts" CASCADE;
DROP TABLE IF EXISTS "chat_messages" CASCADE;
DROP TABLE IF EXISTS "match_participants" CASCADE;
DROP TABLE IF EXISTS "game_matches" CASCADE;
DROP TABLE IF EXISTS "game_match_cards" CASCADE;
DROP TABLE IF EXISTS "withdraw_requests" CASCADE;
DROP TABLE IF EXISTS "daily_challenges" CASCADE;
DROP TABLE IF EXISTS "platform_settings" CASCADE;
DROP TABLE IF EXISTS "notifications" CASCADE;
DROP TABLE IF EXISTS "leaderboard_entries" CASCADE;
DROP TABLE IF EXISTS "transactions" CASCADE;
DROP TABLE IF EXISTS "tournament_participants" CASCADE;
DROP TABLE IF EXISTS "banners" CASCADE;
DROP TABLE IF EXISTS "tournaments" CASCADE;
DROP TABLE IF EXISTS "game_categories" CASCADE;
DROP TABLE IF EXISTS "wallets" CASCADE;
DROP TABLE IF EXISTS "users" CASCADE;

-- Drop enums
DROP TYPE IF EXISTS "UserRole" CASCADE;
DROP TYPE IF EXISTS "GameCategoryType" CASCADE;
DROP TYPE IF EXISTS "Platform" CASCADE;
DROP TYPE IF EXISTS "TournamentStatus" CASCADE;
DROP TYPE IF EXISTS "TournamentType" CASCADE;
DROP TYPE IF EXISTS "TransactionType" CASCADE;
DROP TYPE IF EXISTS "TransactionStatus" CASCADE;
DROP TYPE IF EXISTS "WalletType" CASCADE;
DROP TYPE IF EXISTS "BannerType" CASCADE;
DROP TYPE IF EXISTS "TargetScreen" CASCADE;
DROP TYPE IF EXISTS "TargetRole" CASCADE;
DROP TYPE IF EXISTS "NotificationType" CASCADE;
DROP TYPE IF EXISTS "NotificationPriority" CASCADE;
DROP TYPE IF EXISTS "AchievementCategory" CASCADE;
DROP TYPE IF EXISTS "AchievementRarity" CASCADE;
DROP TYPE IF EXISTS "WithdrawStatus" CASCADE;
DROP TYPE IF EXISTS "MatchStatus" CASCADE;
DROP TYPE IF EXISTS "FraudType" CASCADE;
DROP TYPE IF EXISTS "FraudSeverity" CASCADE;
DROP TYPE IF EXISTS "FraudStatus" CASCADE;
DROP TYPE IF EXISTS "ChallengeType" CASCADE;
DROP TYPE IF EXISTS "ChallengeStatus" CASCADE;
DROP TYPE IF EXISTS "TicketCategory" CASCADE;
DROP TYPE IF EXISTS "TicketStatus" CASCADE;
DROP TYPE IF EXISTS "TicketPriority" CASCADE;

-- Drop _prisma_migrations history entries for this migration
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20260706000000_init';

COMMIT;
