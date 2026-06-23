"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Smile, X } from "lucide-react";
import { cn } from "@/lib/utils";

const EMOJI_CATEGORIES = {
  reactions: {
    label: "Reactions",
    icon: "👍",
    emojis: ["👍", "👎", "❤️", "🔥", "🎉", "😂", "😮", "😢", "😡", "🙏", "💯", "✨", "👀", "💪", "🙌", "🤝"],
  },
  gaming: {
    label: "Gaming",
    icon: "🎮",
    emojis: ["🎮", "🕹️", "🏆", "🎯", "💥", "⚔️", "🛡️", "🔫", "👑", "🥇", "🥈", "🥉", "🔥", "⚡", "💀", "🤖", "👾", "🎲", "🏆", "🏅"],
  },
  gestures: {
    label: "Gestures",
    icon: "👋",
    emojis: ["👋", "🤚", "✋", "🖐️", "👌", "🤌", "✌️", "🤞", "🤟", "🤘", "👊", "✊", "🙌", "👏", "🤲", "🙏"],
  },
  symbols: {
    label: "Symbols",
    icon: "✅",
    emojis: ["✅", "❌", "⭐", "🌟", "💫", "⚡", "💥", "🔥", "🌈", "☀️", "🌙", "💎", "💰", "💸", "🎁", "🎉", "🎊", "🏆", "🏅", "👑"],
  },
  food: {
    label: "Food",
    icon: "🍗",
    emojis: ["🍗", "🍕", "🍔", "🍟", "🌭", "🥪", "🌮", "🌯", "🥙", "🍜", "🍝", "🍣", "🍱", "🍛", "🍤", "🥟", "🍦", "🍰", "🎂", "🍩"],
  },
  activities: {
    label: "Activities",
    icon: "⚽",
    emojis: ["⚽", "🏀", "🏈", "⚾", "🥎", "🎾", "🏐", "🏉", "🥏", "🎱", "🏓", "🏸", "🥅", "🏒", "🏑", "🥍", "🏏", "🥊", "🥋", "⛳"],
  },
};

const RECENTS_KEY = "tournamenthub-recent-emojis";
const MAX_RECENTS = 12;

export function EmojiPicker({
  onPick,
  className,
}: {
  onPick: (emoji: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<keyof typeof EMOJI_CATEGORIES | "recents">("reactions");
  // Initialize recents synchronously via useState initializer (avoids setState-in-effect)
  const [recents, setRecents] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem(RECENTS_KEY);
      return stored ? JSON.parse(stored).slice(0, MAX_RECENTS) : [];
    } catch {
      return [];
    }
  });
  const containerRef = useRef<HTMLDivElement>(null);

  // Close on outside click — use click (not mousedown) so emoji button's onClick fires first
  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [open]);

  const handlePick = (emoji: string) => {
    onPick(emoji);
    // Update recents
    const newRecents = [emoji, ...recents.filter((r) => r !== emoji)].slice(0, MAX_RECENTS);
    setRecents(newRecents);
    try {
      localStorage.setItem(RECENTS_KEY, JSON.stringify(newRecents));
    } catch {
      // ignore
    }
  };

  const currentEmojis =
    activeCategory === "recents" && recents.length > 0
      ? recents
      : EMOJI_CATEGORIES[activeCategory as keyof typeof EMOJI_CATEGORIES]?.emojis || [];

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors",
          open
            ? "border-brand bg-brand/10 text-brand"
            : "border-token bg-overlay text-text-2 hover:text-text-1",
        )}
        aria-label="Pick emoji"
      >
        <Smile className="h-4 w-4" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute bottom-12 right-0 z-50 w-72 overflow-hidden rounded-2xl border border-token bg-raised shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-token p-2">
              <p className="px-2 text-xs font-bold uppercase tracking-wide text-text-2">
                {activeCategory === "recents" ? "Recent" : EMOJI_CATEGORIES[activeCategory as keyof typeof EMOJI_CATEGORIES]?.label}
              </p>
              <button
                onClick={() => setOpen(false)}
                className="rounded-md p-1 text-text-3 hover:bg-overlay hover:text-text-1"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Emoji grid */}
            <div className="grid max-h-48 grid-cols-8 gap-0.5 overflow-y-auto p-2">
              {currentEmojis.length === 0 ? (
                <div className="col-span-8 py-6 text-center">
                  <p className="text-xs text-text-3">No recent emojis yet</p>
                </div>
              ) : (
                currentEmojis.map((emoji, i) => (
                  <button
                    key={`${emoji}-${i}`}
                    onClick={() => handlePick(emoji)}
                    className="flex aspect-square items-center justify-center rounded-md text-lg transition-colors hover:bg-overlay active:scale-90"
                  >
                    {emoji}
                  </button>
                ))
              )}
            </div>

            {/* Category tabs */}
            <div className="flex gap-0.5 border-t border-token p-1.5 overflow-x-auto">
              {recents.length > 0 && (
                <CatTab
                  active={activeCategory === "recents"}
                  onClick={() => setActiveCategory("recents")}
                  icon="🕑"
                  label="Recent"
                />
              )}
              {Object.entries(EMOJI_CATEGORIES).map(([key, cat]) => (
                <CatTab
                  key={key}
                  active={activeCategory === key}
                  onClick={() => setActiveCategory(key as keyof typeof EMOJI_CATEGORIES)}
                  icon={cat.icon}
                  label={cat.label}
                />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function CatTab({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: string;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      title={label}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-md p-1.5 text-base transition-colors",
        active ? "bg-brand/15" : "hover:bg-overlay",
      )}
    >
      {icon}
    </button>
  );
}
