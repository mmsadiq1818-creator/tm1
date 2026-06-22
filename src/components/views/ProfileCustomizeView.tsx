"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  Save,
  Youtube,
  Instagram,
  MessageCircle,
  Twitter,
  Globe,
  Gamepad2,
  Smartphone,
  Monitor,
  CheckCircle2,
  User as UserIcon,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import {
  AVATAR_EMOJIS,
  AVATAR_COLORS,
  BANNER_COLORS,
  COUNTRIES,
  SKILL_LEVELS,
} from "@/lib/mock-data";
import { GAMING_ADDA_CARDS } from "@/lib/gaming-adda-data";
import { cn } from "@/lib/utils";
import type { ProfileCustomization } from "@/lib/types";

export function ProfileCustomizeView() {
  const { profileCustomization, updateProfileCustomization, navigate, pushToast } = useAppStore();
  const [draft, setDraft] = useState<ProfileCustomization>(profileCustomization);

  const handleSave = () => {
    updateProfileCustomization(draft);
    pushToast({
      title: "Profile Updated ✓",
      description: "Your customization has been saved successfully.",
      variant: "success",
    });
    navigate("profile");
  };

  const toggleFavoriteGame = (slug: string) => {
    setDraft((prev) => ({
      ...prev,
      favoriteGames: prev.favoriteGames.includes(slug)
        ? prev.favoriteGames.filter((g) => g !== slug)
        : [...prev.favoriteGames, slug],
    }));
  };

  return (
    <div className="space-y-4 fade-in pb-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate("profile")}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-token bg-overlay text-text-2"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-text-1">Customize Profile</h1>
          <p className="text-[11px] text-text-3">Personalize your gaming identity</p>
        </div>
        <button
          onClick={handleSave}
          className="flex items-center gap-1.5 rounded-lg gradient-brand px-4 py-2 text-xs font-bold text-white"
        >
          <Save className="h-3.5 w-3.5" />
          Save
        </button>
      </div>

      {/* Live preview */}
      <div
        className="relative overflow-hidden rounded-2xl border p-4"
        style={{
          background: `linear-gradient(135deg, ${draft.bannerColor}30 0%, ${draft.bannerColor}10 50%, transparent 100%)`,
          borderColor: `${draft.bannerColor}40`,
        }}
      >
        <div className="flex items-center gap-3">
          <div
            className="flex h-16 w-16 items-center justify-center rounded-2xl text-3xl"
            style={{
              backgroundColor: `${draft.avatarColor}22`,
              border: `2px solid ${draft.avatarColor}`,
            }}
          >
            {draft.avatarEmoji}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-base font-bold text-text-1">Arjun Sharma</p>
            <p className="text-xs text-text-3 truncate">{draft.gamingId || "No gaming ID"}</p>
            <div className="mt-1 flex items-center gap-2">
              <span
                className="rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide"
                style={{
                  backgroundColor: `${SKILL_LEVELS.find((s) => s.value === draft.skillLevel)?.color || "#7C3AED"}22`,
                  color: SKILL_LEVELS.find((s) => s.value === draft.skillLevel)?.color || "#7C3AED",
                }}
              >
                {SKILL_LEVELS.find((s) => s.value === draft.skillLevel)?.icon} {SKILL_LEVELS.find((s) => s.value === draft.skillLevel)?.label}
              </span>
              <span className="text-[10px] text-text-3">{draft.country}</span>
            </div>
          </div>
        </div>
        {draft.bio && (
          <p className="mt-3 text-xs text-text-2 leading-relaxed">{draft.bio}</p>
        )}
      </div>

      {/* Bio */}
      <Section title="About Me">
        <div className="p-3">
          <label className="text-[11px] uppercase tracking-wide text-text-3">Bio</label>
          <textarea
            value={draft.bio}
            onChange={(e) => setDraft({ ...draft, bio: e.target.value.slice(0, 200) })}
            placeholder="Tell other players about yourself..."
            rows={3}
            className="mt-1.5 w-full resize-none rounded-lg border border-token bg-overlay px-3 py-2 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
          />
          <p className="mt-1 text-right text-[10px] text-text-3">{draft.bio.length}/200</p>
        </div>
      </Section>

      {/* Gaming ID */}
      <Section title="Gaming Identity">
        <div className="p-3 space-y-3">
          <div>
            <label className="text-[11px] uppercase tracking-wide text-text-3">Gaming ID</label>
            <input
              value={draft.gamingId}
              onChange={(e) => setDraft({ ...draft, gamingId: e.target.value.toUpperCase().slice(0, 20) })}
              placeholder="e.g. ARJUN_FF_MAX"
              className="mt-1.5 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm font-mono text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
            />
          </div>

          {/* Platform */}
          <div>
            <label className="text-[11px] uppercase tracking-wide text-text-3">Gaming Platform</label>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {([
                { value: "mobile", label: "Mobile", icon: Smartphone },
                { value: "pc", label: "PC", icon: Monitor },
                { value: "both", label: "Both", icon: Gamepad2 },
              ] as const).map((p) => (
                <button
                  key={p.value}
                  onClick={() => setDraft({ ...draft, gamingPlatform: p.value })}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-lg border py-2.5 text-xs font-semibold transition-colors",
                    draft.gamingPlatform === p.value
                      ? "border-brand bg-brand/10 text-brand"
                      : "border-token bg-overlay text-text-2",
                  )}
                >
                  <p.icon className="h-3.5 w-3.5" />
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Country */}
          <div>
            <label className="text-[11px] uppercase tracking-wide text-text-3">Country</label>
            <select
              value={draft.country}
              onChange={(e) => setDraft({ ...draft, country: e.target.value })}
              className="mt-1.5 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm text-text-1 focus:border-brand focus:outline-none"
            >
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {/* Skill Level */}
          <div>
            <label className="text-[11px] uppercase tracking-wide text-text-3">Skill Level</label>
            <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SKILL_LEVELS.map((s) => (
                <button
                  key={s.value}
                  onClick={() => setDraft({ ...draft, skillLevel: s.value })}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-lg border py-2.5 text-xs font-semibold transition-colors",
                    draft.skillLevel === s.value
                      ? "border-transparent"
                      : "border-token bg-overlay text-text-2",
                  )}
                  style={draft.skillLevel === s.value ? { backgroundColor: `${s.color}22`, borderColor: `${s.color}55`, color: s.color } : undefined}
                >
                  <span className="text-lg">{s.icon}</span>
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Section>

      {/* Avatar customization */}
      <Section title="Avatar">
        <div className="p-3 space-y-3">
          {/* Avatar emoji picker */}
          <div>
            <label className="text-[11px] uppercase tracking-wide text-text-3">Avatar Icon</label>
            <div className="mt-1.5 grid grid-cols-8 gap-1.5">
              {AVATAR_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => setDraft({ ...draft, avatarEmoji: emoji })}
                  className={cn(
                    "flex aspect-square items-center justify-center rounded-lg border text-xl transition-colors",
                    draft.avatarEmoji === emoji
                      ? "border-brand bg-brand/15"
                      : "border-token bg-overlay hover:border-brand/40",
                  )}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          {/* Avatar color */}
          <div>
            <label className="text-[11px] uppercase tracking-wide text-text-3">Avatar Color</label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {AVATAR_COLORS.map((color) => (
                <button
                  key={color}
                  onClick={() => setDraft({ ...draft, avatarColor: color })}
                  className={cn(
                    "h-8 w-8 rounded-full transition-transform",
                    draft.avatarColor === color ? "ring-2 ring-white ring-offset-2 ring-offset-base scale-110" : "",
                  )}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>

          {/* Banner color */}
          <div>
            <label className="text-[11px] uppercase tracking-wide text-text-3">Banner Color</label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {BANNER_COLORS.map((color) => (
                <button
                  key={color}
                  onClick={() => setDraft({ ...draft, bannerColor: color })}
                  className={cn(
                    "h-8 w-8 rounded-full transition-transform",
                    draft.bannerColor === color ? "ring-2 ring-white ring-offset-2 ring-offset-base scale-110" : "",
                  )}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
        </div>
      </Section>

      {/* Favorite games */}
      <Section title="Favorite Games">
        <div className="p-3">
          <p className="text-[11px] text-text-3 mb-2">Select your favorite games to show on your profile</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {GAMING_ADDA_CARDS.map((card) => {
              const selected = draft.favoriteGames.includes(card.gameSlug);
              return (
                <button
                  key={card.gameSlug}
                  onClick={() => toggleFavoriteGame(card.gameSlug)}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border p-3 text-left transition-colors",
                    selected
                      ? "border-transparent"
                      : "border-token bg-overlay hover:border-brand/40",
                  )}
                  style={selected ? { backgroundColor: `${card.primaryColor}22`, borderColor: `${card.primaryColor}55` } : undefined}
                >
                  <span className="text-2xl">{card.icon}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-text-1 truncate">{card.gameName}</p>
                  </div>
                  {selected && <CheckCircle2 className="h-4 w-4" style={{ color: card.primaryColor }} />}
                </button>
              );
            })}
          </div>
        </div>
      </Section>

      {/* Social links */}
      <Section title="Social Links">
        <div className="p-3 space-y-3">
          <SocialInput
            icon={Youtube}
            label="YouTube"
            value={draft.socialLinks.youtube || ""}
            onChange={(v) => setDraft({ ...draft, socialLinks: { ...draft.socialLinks, youtube: v } })}
            placeholder="https://youtube.com/@yourchannel"
            color="#FF0000"
          />
          <SocialInput
            icon={Instagram}
            label="Instagram"
            value={draft.socialLinks.instagram || ""}
            onChange={(v) => setDraft({ ...draft, socialLinks: { ...draft.socialLinks, instagram: v } })}
            placeholder="https://instagram.com/yourhandle"
            color="#E1306C"
          />
          <SocialInput
            icon={MessageCircle}
            label="Discord"
            value={draft.socialLinks.discord || ""}
            onChange={(v) => setDraft({ ...draft, socialLinks: { ...draft.socialLinks, discord: v } })}
            placeholder="username#1234"
            color="#5865F2"
          />
          <SocialInput
            icon={Twitter}
            label="Twitter"
            value={draft.socialLinks.twitter || ""}
            onChange={(v) => setDraft({ ...draft, socialLinks: { ...draft.socialLinks, twitter: v } })}
            placeholder="https://twitter.com/yourhandle"
            color="#1DA1F2"
          />
        </div>
      </Section>

      {/* Save button */}
      <button
        onClick={handleSave}
        className="flex w-full items-center justify-center gap-2 rounded-xl gradient-brand py-3.5 text-sm font-bold text-white transition-transform active:scale-95"
      >
        <Save className="h-4 w-4" />
        Save Profile Changes
      </button>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-token bg-raised">
      <div className="border-b border-token bg-overlay/50 px-3 py-2">
        <h3 className="text-xs font-bold uppercase tracking-wide text-text-2">{title}</h3>
      </div>
      {children}
    </div>
  );
}

function SocialInput({
  icon: Icon,
  label,
  value,
  onChange,
  placeholder,
  color,
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  color: string;
}) {
  return (
    <div>
      <label className="text-[11px] uppercase tracking-wide text-text-3 flex items-center gap-1.5">
        <Icon className="h-3 w-3" style={{ color }} />
        {label}
      </label>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mt-1.5 w-full rounded-lg border border-token bg-overlay px-3 py-2 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none"
      />
    </div>
  );
}
