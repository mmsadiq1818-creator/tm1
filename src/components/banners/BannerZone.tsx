"use client";

import { useState } from "react";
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

function BannerStrip({ banner, onOpen }: { banner: Banner; onOpen: (banner: Banner) => void }) {
  const { dismissBanner, trackBannerClick } = useAppStore();
  const meta = bannerTypeMeta(banner.type);
  const Icon = ICONS[banner.type] || Info;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -10, height: 0 }}
      animate={{ opacity: 1, y: 0, height: "auto" }}
      exit={{ opacity: 0, height: 0, marginTop: 0 }}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
      className="relative overflow-hidden rounded-xl border cursor-pointer"
      style={{
        backgroundColor: meta.bg,
        borderColor: meta.border,
      }}
      onClick={() => {
        trackBannerClick(banner.id);
        onOpen(banner);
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
            onClick={(e) => {
              e.stopPropagation();
              trackBannerClick(banner.id);
              onOpen(banner);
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
            onClick={(e) => {
              e.stopPropagation();
              dismissBanner(banner.id);
            }}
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

// ============================================================
// ANNOUNCEMENT MODAL — full announcement message
// ============================================================
function AnnouncementModal({ banner, onClose }: { banner: Banner; onClose: () => void }) {
  const meta = bannerTypeMeta(banner.type);
  const Icon = ICONS[banner.type] || Info;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 50, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-[85vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border bg-base shadow-2xl"
        style={{ borderColor: meta.border }}
      >
        {/* Header */}
        <div
          className="flex items-center gap-3 p-4 sticky top-0 z-10"
          style={{ backgroundColor: meta.bg }}
        >
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: `${meta.icon}22` }}
          >
            <Icon className="h-5 w-5" style={{ color: meta.icon }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] uppercase tracking-wide font-bold" style={{ color: meta.icon }}>
              Announcement
            </p>
            <p className="truncate text-sm font-bold" style={{ color: meta.text }}>
              {banner.title}
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-white/10"
            style={{ color: meta.text }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-3">
          {banner.subtitle && (
            <p className="text-sm font-semibold text-text-1">{banner.subtitle}</p>
          )}
          {banner.message && (
            <p className="text-sm leading-relaxed text-text-2 whitespace-pre-wrap">{banner.message}</p>
          )}

          {/* Metadata */}
          <div className="rounded-xl border border-token bg-overlay/40 p-3 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-text-3">Type</span>
              <span className="font-semibold uppercase" style={{ color: meta.icon }}>{banner.type}</span>
            </div>
            {banner.priority !== undefined && (
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-text-3">Priority</span>
                <span className="font-semibold text-text-2">{banner.priority}</span>
              </div>
            )}
            {banner.createdAt && (
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-text-3">Created</span>
                <span className="font-semibold text-text-2">
                  {new Date(banner.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                </span>
              </div>
            )}
            {banner.expiresAt && (
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-text-3">Expires</span>
                <span className="font-semibold text-text-2">
                  {new Date(banner.expiresAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                </span>
              </div>
            )}
          </div>

          {/* CTA button */}
          {banner.ctaText && (
            <button
              onClick={onClose}
              className="flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white transition-transform active:scale-95"
              style={{ backgroundColor: meta.icon }}
            >
              {banner.ctaText}
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

export function BannerZone({ targetScreen }: { targetScreen: "all" | "home" | "wallet" | "tournaments" | "profile" }) {
  const banners = useAppStore((s) => s.banners);
  const [selectedBanner, setSelectedBanner] = useState<Banner | null>(null);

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
    <>
      <div className="space-y-2">
        <AnimatePresence mode="popLayout">
          {visibleBanners.map((banner) => (
            <BannerStrip key={banner.id} banner={banner} onOpen={setSelectedBanner} />
          ))}
        </AnimatePresence>
      </div>

      {/* Full announcement modal */}
      <AnimatePresence>
        {selectedBanner && (
          <AnnouncementModal
            banner={selectedBanner}
            onClose={() => setSelectedBanner(null)}
          />
        )}
      </AnimatePresence>
    </>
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
