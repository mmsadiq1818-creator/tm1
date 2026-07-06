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
// ANNOUNCEMENT MODAL — full announcement message (matches video design)
// ============================================================
function AnnouncementModal({ banner, onClose }: { banner: Banner; onClose: () => void }) {
  const meta = bannerTypeMeta(banner.type);
  const Icon = ICONS[banner.type] || Info;

  // Body text shown below the title — falls back to subtitle then message
  const bodyText = banner.message || banner.subtitle || "";

  // Format createdAt as "05 Jul" (DD MMM) to match the video
  const createdLabel = banner.createdAt
    ? new Date(banner.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })
    : null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.92, opacity: 0, y: 10 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.92, opacity: 0, y: 10 }}
        transition={{ type: "spring", stiffness: 380, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl border shadow-2xl overflow-hidden"
        style={{
          backgroundColor: meta.bg,
          borderColor: meta.border,
          color: meta.text,
        }}
      >
        {/* Header — icon + "Announcement" label + close X */}
        <div
          className="flex items-center gap-3 px-4 py-3.5 border-b"
          style={{ borderColor: `${meta.border}` }}
        >
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
            style={{ backgroundColor: `${meta.icon}22` }}
          >
            <Icon className="h-5 w-5" style={{ color: meta.icon }} />
          </div>
          <p
            className="flex-1 text-[13px] font-bold uppercase tracking-wider"
            style={{ color: meta.text }}
          >
            Announcement
          </p>
          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-white/10"
            style={{ color: meta.text }}
            aria-label="Close announcement"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-4 py-4 space-y-3">
          {/* Title */}
          <h2
            className="text-[17px] font-bold leading-tight"
            style={{ color: meta.text }}
          >
            {banner.title}
          </h2>

          {/* Body text shown above the DETAILS box (uses subtitle, then message) */}
          {banner.subtitle && (
            <p
              className="text-[13px] leading-relaxed"
              style={{ color: meta.text, opacity: 0.92 }}
            >
              {banner.subtitle}
            </p>
          )}

          {/* DETAILS sub-box */}
          <div
            className="rounded-xl border p-3.5 space-y-2"
            style={{
              backgroundColor: `${meta.icon}14`,
              borderColor: `${meta.icon}33`,
            }}
          >
            <p
              className="text-[10px] font-bold uppercase tracking-widest"
              style={{ color: meta.icon }}
            >
              Details
            </p>

            {/* Reiterated body text inside DETAILS box (uses message if present, else subtitle) */}
            {bodyText && (
              <p
                className="text-[13px] leading-relaxed"
                style={{ color: meta.text, opacity: 0.95 }}
              >
                {bodyText}
              </p>
            )}

            {/* Metadata rows — "Type: warning", "Priority: 5", "Created: 05 Jul" */}
            <div className="pt-1 space-y-1">
              <div className="flex items-center text-[12px]" style={{ color: meta.text, opacity: 0.85 }}>
                <span style={{ opacity: 0.7 }}>Type:&nbsp;</span>
                <span className="font-semibold lowercase">{banner.type}</span>
              </div>
              {banner.priority !== undefined && (
                <div className="flex items-center text-[12px]" style={{ color: meta.text, opacity: 0.85 }}>
                  <span style={{ opacity: 0.7 }}>Priority:&nbsp;</span>
                  <span className="font-semibold">{banner.priority}</span>
                </div>
              )}
              {createdLabel && (
                <div className="flex items-center text-[12px]" style={{ color: meta.text, opacity: 0.85 }}>
                  <span style={{ opacity: 0.7 }}>Created:&nbsp;</span>
                  <span className="font-semibold">{createdLabel}</span>
                </div>
              )}
              {banner.expiresAt && (
                <div className="flex items-center text-[12px]" style={{ color: meta.text, opacity: 0.85 }}>
                  <span style={{ opacity: 0.7 }}>Expires:&nbsp;</span>
                  <span className="font-semibold">
                    {new Date(banner.expiresAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* CTA button (kept for promo banners with ctaText) */}
          {banner.ctaText && (
            <button
              onClick={onClose}
              className="flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-[13px] font-bold text-white transition-transform active:scale-95"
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
