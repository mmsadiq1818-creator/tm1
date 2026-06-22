"use client";

import { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ChevronRight, Info, AlertTriangle, CheckCircle, AlertCircle, Megaphone } from "lucide-react";
import type { Banner } from "@/lib/types";
import { bannerTypeMeta, cn } from "@/lib/utils";
import { useAppStore } from "@/lib/store";

const ICONS: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  critical: AlertCircle,
  warning: AlertTriangle,
  info: Info,
  success: CheckCircle,
  promo: Megaphone,
};

export function BannerStrip({ banner }: { banner: Banner }) {
  const { dismissBanner, trackBannerClick, navigate } = useAppStore();
  const meta = bannerTypeMeta(banner.type);
  const Icon = ICONS[banner.type] || Info;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -10, height: 0 }}
      animate={{ opacity: 1, y: 0, height: "auto" }}
      exit={{ opacity: 0, height: 0, marginTop: 0 }}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
      className="relative overflow-hidden rounded-xl border"
      style={{
        backgroundColor: meta.bg,
        borderColor: meta.border,
      }}
    >
      <div className="flex items-center gap-3 p-3 sm:p-3.5">
        <div
          className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg"
          style={{ backgroundColor: `${meta.icon}22` }}
        >
          <Icon className="h-4 w-4 sm:h-5 sm:w-5" style={{ color: meta.icon }} />
        </div>
        <div className="min-w-0 flex-1">
          <p
            className="truncate text-sm font-semibold sm:text-[15px]"
            style={{ color: meta.text }}
          >
            {banner.title}
          </p>
          {banner.subtitle && (
            <p
              className="mt-0.5 line-clamp-1 text-xs sm:text-[13px]"
              style={{ color: meta.text, opacity: 0.85 }}
            >
              {banner.subtitle}
            </p>
          )}
        </div>
        {banner.ctaText && (
          <button
            onClick={() => {
              trackBannerClick(banner.id);
              if (banner.ctaAction?.startsWith("navigate:tournament:")) {
                const tid = banner.ctaAction.split(":")[2];
                navigate("tournament-detail", { tournamentId: tid });
              } else if (banner.ctaAction === "navigate:tournaments") {
                navigate("games");
              }
            }}
            className="flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold sm:text-[13px] transition-colors"
            style={{
              backgroundColor: `${meta.icon}33`,
              color: meta.text,
            }}
          >
            <span className="hidden sm:inline">{banner.ctaText}</span>
            <span className="sm:hidden">Go</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        )}
        {banner.isDismissible && (
          <button
            onClick={() => dismissBanner(banner.id)}
            className="shrink-0 rounded-lg p-1 transition-colors hover:bg-white/10"
            style={{ color: meta.text }}
            aria-label="Dismiss banner"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </motion.div>
  );
}

export function BannerZone({ targetScreen }: { targetScreen: "all" | "home" | "wallet" | "tournaments" | "profile" }) {
  const banners = useAppStore((s) => s.banners);
  const visibleBanners = banners
    .filter(
      (b) =>
        b.isActive &&
        !b.dismissedByMe &&
        (b.targetScreen === "all" || b.targetScreen === targetScreen) &&
        (!b.expiresAt || new Date(b.expiresAt).getTime() > Date.now()),
    )
    .sort((a, b) => b.priority - a.priority)
    .slice(0, 3);

  if (visibleBanners.length === 0) return null;

  return (
    <div className="space-y-2">
      <AnimatePresence mode="popLayout">
        {visibleBanners.map((banner) => (
          <BannerStrip key={banner.id} banner={banner} />
        ))}
      </AnimatePresence>
    </div>
  );
}

export function LiveTicker() {
  const tournaments = useAppStore((s) => s.tournaments);
  const live = tournaments.filter((t) => t.status === "live");
  if (live.length === 0) return null;
  const items = [...live, ...live, ...live];

  return (
    <div className="relative overflow-hidden rounded-xl border border-token bg-raised">
      <div className="flex items-center">
        <div className="flex shrink-0 items-center gap-1.5 border-r border-token bg-red-500/10 px-3 py-2">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75"></span>
            <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500"></span>
          </span>
          <span className="text-xs font-bold tracking-wide text-red-400">LIVE</span>
        </div>
        <div className="relative flex-1 overflow-hidden">
          <div className="flex ticker-scroll whitespace-nowrap py-2">
            {items.map((t, i) => (
              <span key={i} className="mx-4 text-xs text-text-2">
                <span className="mr-1.5" style={{ color: t.gamePrimaryColor }}>{t.gameIcon}</span>
                <span className="font-medium text-text-1">{t.name}</span>
                <span className="mx-2 text-text-3">·</span>
                <span className="text-gold">₹{t.prizePool.toLocaleString("en-IN")}</span>
                <span className="mx-2 text-text-3">·</span>
                <span className="text-green-400">{t.currentParticipants}/{t.maxParticipants} players</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
