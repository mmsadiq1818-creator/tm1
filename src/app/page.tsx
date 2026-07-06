"use client";

import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAppStore } from "@/lib/store";
import { GAMING_ADDA_CARDS } from "@/lib/gaming-adda-data";
import { Topbar, BottomNav } from "@/components/layout/Shell";
import { ToastContainer } from "@/components/layout/ToastContainer";
import { AchievementToast } from "@/components/layout/AchievementToast";

import { SplashView } from "@/components/views/SplashView";
import { AuthView } from "@/components/views/AuthView";
import { HomeView } from "@/components/views/HomeView";
import { GamesView } from "@/components/views/GamesView";
import { GameDetailView } from "@/components/views/GameDetailView";
import { GameModesView } from "@/components/views/GameModesView";
import { GameMatchesView } from "@/components/views/GameMatchesView";
import { TournamentDetailView } from "@/components/views/TournamentDetailView";
import { WalletView } from "@/components/views/WalletView";
import { AddMoneyView } from "@/components/views/AddMoneyView";
import { QRPaymentView } from "@/components/views/QRPaymentView";
import { PaymentSuccessView } from "@/components/views/PaymentSuccessView";
import { WithdrawView } from "@/components/views/WithdrawView";
import { LeaderboardView } from "@/components/views/LeaderboardView";
import { ProfileView } from "@/components/views/ProfileView";
import { NotificationsView } from "@/components/views/NotificationsView";
import { ReferralView } from "@/components/views/ReferralView";
import { SettingsView, ProfileEditView } from "@/components/views/SettingsView";
import { AdminDashboardView } from "@/components/views/AdminDashboardView";
import { SuperAdminView } from "@/components/views/SuperAdminView";
import { WebhookSimulatorView } from "@/components/views/WebhookSimulatorView";
import { AchievementsView } from "@/components/views/AchievementsView";
import { GamingAddaView } from "@/components/views/GamingAddaView";
import { MyMatchesView } from "@/components/views/MyMatchesView";
import { MatchResultsView } from "@/components/views/MatchResultsView";
import { MatchDetailView } from "@/components/views/MatchDetailView";
import { ProfileCustomizeView } from "@/components/views/ProfileCustomizeView";
import { DailyChallengesView } from "@/components/views/DailyChallengesView";
import { AdminMatchPricingView } from "@/components/views/AdminMatchPricingView";
import { RulesView, KycView, SupportView } from "@/components/views/EssentialViews";

export default function Page() {
  const { currentView, isAuthenticated, joinedMatchIds, pushToast, pushNotification, simulateMatchSlotJoin } = useAppStore();
  const remindedMatchIds = useRef<Set<string>>(new Set());

  // Scroll to top on view change
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [currentView]);

  // Match start reminder — checks every 30s for joined matches starting within 5 min
  useEffect(() => {
    if (!isAuthenticated || joinedMatchIds.length === 0) return;

    const checkReminders = () => {
      GAMING_ADDA_CARDS.forEach((card) => {
        card.matches.forEach((match) => {
          if (!joinedMatchIds.includes(match.id)) return;
          if (remindedMatchIds.current.has(match.id)) return;

          const startMs = new Date(match.startTime).getTime();
          const fiveMinBefore = startMs - 5 * 60 * 1000;
          const now = Date.now();

          // If we're within the 5-min window (and match hasn't started yet)
          if (now >= fiveMinBefore && now < startMs) {
            const minsLeft = Math.ceil((startMs - now) / 60000);
            remindedMatchIds.current.add(match.id);

            pushToast({
              title: "⏰ Match Starting Soon!",
              description: `${card.gameName} ${match.title} (${match.mode}) starts in ${minsLeft} min. Room credentials now available!`,
              variant: "warning",
            });
            pushNotification({
              type: "match",
              title: "Match Starting Soon",
              body: `${card.gameName} ${match.title} (${match.mode}) starts in ${minsLeft} min. Room ID & Password are now available in My Matches.`,
            });
          }
        });
      });
    };

    checkReminders();
    const interval = setInterval(checkReminders, 30000);
    return () => clearInterval(interval);
  }, [isAuthenticated, joinedMatchIds, pushToast, pushNotification]);

  // Real-time simulated slot updates — other users join matches every 10-20s
  useEffect(() => {
    if (!isAuthenticated) return;
    const simulateJoins = () => {
      // 60% chance of a slot update happening each interval
      if (Math.random() < 0.6) {
        simulateMatchSlotJoin();
      }
    };
    const interval = setInterval(simulateJoins, 10000 + Math.random() * 10000);
    return () => clearInterval(interval);
  }, [isAuthenticated, simulateMatchSlotJoin]);

  // Splash view (full-screen, no chrome)
  if (currentView === "splash") {
    return (
      <div className="min-h-screen bg-base">
        <SplashView />
      </div>
    );
  }

  // Auth views (full-screen, no chrome)
  if (currentView === "auth-login" || currentView === "auth-register") {
    return (
      <div className="min-h-screen bg-base">
        <AuthView mode={currentView === "auth-register" ? "register" : "login"} />
        <ToastContainer />
      </div>
    );
  }

  // If not authenticated but trying to access app views, show auth
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-base">
        <AuthView mode="login" />
        <ToastContainer />
      </div>
    );
  }

  // App views — header only on the Play (home) page, footer on all pages
  const showChrome = currentView === "home";
  return (
    <div className="flex min-h-screen flex-col bg-base">
      {showChrome && <Topbar />}

      <main className="flex-1 pb-24 md:pb-8">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentView}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <CurrentView />
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      <BottomNav />
      <ToastContainer />
      <AchievementToast />
    </div>
  );
}

function CurrentView() {
  const { currentView } = useAppStore();

  switch (currentView) {
    case "home":
      return <HomeView />;
    case "games":
      return <GamesView />;
    case "game-detail":
      return <GameDetailView />;
    case "game-modes":
      return <GameModesView />;
    case "game-matches":
      return <GameMatchesView />;
    case "tournament-detail":
      return <TournamentDetailView />;
    case "wallet":
      return <WalletView />;
    case "wallet-add":
      return <AddMoneyView />;
    case "wallet-qr":
      return <QRPaymentView />;
    case "wallet-success":
      return <PaymentSuccessView />;
    case "wallet-withdraw":
      return <WithdrawView />;
    case "leaderboard":
      return <LeaderboardView />;
    case "profile":
      return <ProfileView />;
    case "profile-edit":
      return <ProfileEditView />;
    case "notifications":
      return <NotificationsView />;
    case "referral":
      return <ReferralView />;
    case "settings":
      return <SettingsView />;
    case "admin-dashboard":
    case "admin-banners":
    case "admin-tournaments":
    case "admin-users":
    case "admin-withdrawals":
      return <AdminDashboardView />;
    case "admin-super":
      return <SuperAdminView />;
    case "admin-webhook":
      return <WebhookSimulatorView />;
    case "achievements":
      return <AchievementsView />;
    case "gaming-adda":
      return <GamingAddaView />;
    case "my-matches":
      return <MyMatchesView />;
    case "match-results":
      return <MatchResultsView />;
    case "match-detail":
      return <MatchDetailView />;
    case "profile-customize":
      return <ProfileCustomizeView />;
    case "daily-challenges":
      return <DailyChallengesView />;
    case "admin-match-pricing":
      return <AdminMatchPricingView />;
    case "rules":
      return <RulesView />;
    case "kyc":
      return <KycView />;
    case "support":
      return <SupportView />;
    default:
      return <HomeView />;
  }
}
