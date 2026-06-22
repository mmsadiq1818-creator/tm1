"use client";

import { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAppStore } from "@/lib/store";
import { Topbar, BottomNav } from "@/components/layout/Shell";
import { ToastContainer } from "@/components/layout/ToastContainer";
import { AchievementToast } from "@/components/layout/AchievementToast";

import { SplashView } from "@/components/views/SplashView";
import { AuthView } from "@/components/views/AuthView";
import { HomeView } from "@/components/views/HomeView";
import { GamesView } from "@/components/views/GamesView";
import { GameDetailView } from "@/components/views/GameDetailView";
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
import { BracketView } from "@/components/tournament/BracketView";
import { SuperAdminView } from "@/components/views/SuperAdminView";
import { WebhookSimulatorView } from "@/components/views/WebhookSimulatorView";
import { AchievementsView } from "@/components/views/AchievementsView";
import { GamingAddaView } from "@/components/views/GamingAddaView";
import { MyMatchesView } from "@/components/views/MyMatchesView";

export default function Page() {
  const { currentView, isAuthenticated } = useAppStore();

  // Scroll to top on view change
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [currentView]);

  // Splash view (full-screen, no chrome)
  if (currentView === "splash") {
    return (
      <div className="min-h-screen bg-base">
        <SplashView />
      </div>
    );
  }

  // Auth views (full-screen, no chrome)
  if (currentView === "auth-login" || currentView === "auth-register" || currentView === "auth-otp") {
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

  // App views with chrome
  return (
    <div className="flex min-h-screen flex-col bg-base">
      <Topbar />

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
    case "tournament-detail":
      return <TournamentDetailView />;
    case "tournament-bracket":
      return <BracketView />;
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
    default:
      return <HomeView />;
  }
}
