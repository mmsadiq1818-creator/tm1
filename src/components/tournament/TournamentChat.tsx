"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Send, MessageCircle, Users, Radio } from "lucide-react";
import { useTournamentChat, useSocket } from "@/lib/useSocket";
import { useAppStore } from "@/lib/store";
import { relativeTime, cn, initials } from "@/lib/utils";
import { EmojiPicker } from "./EmojiPicker";
import { playSound } from "@/lib/sounds";

export function TournamentChat({ tournamentId }: { tournamentId: string }) {
  const { user } = useAppStore();
  const { messages, sendMessage } = useTournamentChat(tournamentId);
  const { isConnected, onlineCount } = useSocket();
  const [input, setInput] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom when new messages arrive (only if user is near bottom)
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 100;
    if (isNearBottom) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    // Play message sound if the latest message is from someone else
    if (messages.length > 0) {
      const lastMsg = messages[messages.length - 1];
      if (lastMsg.userId !== user?.id && !lastMsg.isSystem) {
        playSound("message");
      }
    }
  }, [messages.length]);

  // Auto-resize textarea
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 120) + "px";
  }, [input]);

  const handleSend = () => {
    if (!input.trim() || !user) return;
    sendMessage(input, {
      id: user.id,
      name: user.name,
      avatarColor: "#7C3AED",
    });
    setInput("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleEmojiPick = (emoji: string) => {
    const el = inputRef.current;
    if (!el) {
      setInput((prev) => prev + emoji);
      return;
    }
    // Insert at cursor position
    const start = el.selectionStart ?? input.length;
    const end = el.selectionEnd ?? input.length;
    const newText = input.slice(0, start) + emoji + input.slice(end);
    setInput(newText);
    // Move cursor after emoji (in next tick)
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-token bg-raised">
      {/* Header */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="flex w-full items-center gap-3 border-b border-token p-3 transition-colors hover:bg-overlay/50"
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand/15">
          <MessageCircle className="h-4 w-4 text-brand" />
        </div>
        <div className="flex-1 text-left">
          <p className="text-sm font-bold text-text-1">Tournament Chat</p>
          <p className="text-[11px] text-text-3">
            {messages.length} message{messages.length !== 1 ? "s" : ""} ·{" "}
            {isConnected ? (
              <span className="text-green-400">
                <Users className="inline h-2.5 w-2.5 mr-0.5" />
                {Math.max(1, onlineCount)} online
              </span>
            ) : (
              <span className="text-text-3">connecting…</span>
            )}
          </p>
        </div>
        {isConnected && (
          <span className="flex items-center gap-1 rounded-md bg-green-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-green-400">
            <Radio className="h-2.5 w-2.5 live-pulse" />
            Live
          </span>
        )}
      </button>

      <AnimatePresence initial={false}>
        {!collapsed && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {/* Messages */}
            <div
              ref={scrollContainerRef}
              className="max-h-80 min-h-[200px] space-y-2 overflow-y-auto p-3"
            >
              {messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-8">
                  <MessageCircle className="h-8 w-8 text-text-3" />
                  <p className="mt-2 text-xs text-text-2">No messages yet</p>
                  <p className="text-[10px] text-text-3">Be the first to say hi!</p>
                </div>
              ) : (
                messages.map((msg) => (
                  <ChatMessageRow
                    key={msg.id}
                    message={msg}
                    isOwn={msg.userId === user?.id}
                  />
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Composer */}
            <div className="border-t border-token p-2">
              <div className="flex items-end gap-2">
                <EmojiPicker onPick={handleEmojiPick} />
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={isConnected ? "Type a message..." : "Connecting..."}
                  disabled={!isConnected}
                  maxLength={500}
                  rows={1}
                  className="flex-1 resize-none rounded-lg border border-token bg-overlay px-3 py-2 text-sm text-text-1 placeholder:text-text-3 focus:border-brand focus:outline-none disabled:opacity-50"
                  style={{ minHeight: 36, maxHeight: 120 }}
                />
                <button
                  onClick={handleSend}
                  disabled={!input.trim() || !isConnected}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg gradient-brand text-white transition-transform active:scale-90 disabled:opacity-40"
                  aria-label="Send message"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1.5 px-1 text-[10px] text-text-3">
                Be respectful · No spam · Enter to send · Shift+Enter for newline · {input.length}/500
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ChatMessageRow({
  message,
  isOwn,
}: {
  message: import("@/lib/types").ChatMessage;
  isOwn: boolean;
}) {
  if (message.isSystem) {
    return (
      <div className="flex justify-center py-1">
        <div className="rounded-full bg-overlay px-3 py-1 text-center">
          <p className="text-[11px] text-text-3">
            <span className="font-semibold text-brand">{message.userName}</span>
            {" · "}
            {message.text}
          </p>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={cn(
        "flex gap-2",
        isOwn && "flex-row-reverse",
      )}
    >
      <div
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
        style={{ backgroundColor: message.userAvatarColor }}
      >
        {initials(message.userName)}
      </div>
      <div className={cn("flex-1 min-w-0", isOwn && "flex flex-col items-end")}>
        <div className="flex items-baseline gap-2">
          <span
            className={cn(
              "text-xs font-semibold",
              isOwn ? "text-brand" : "text-text-1",
            )}
          >
            {message.userName}
            {isOwn && <span className="ml-1 text-[9px] text-text-3">(you)</span>}
          </span>
          <span className="text-[10px] text-text-3">
            {relativeTime(message.createdAt)}
          </span>
        </div>
        <div
          className={cn(
            "mt-0.5 inline-block max-w-[85%] rounded-2xl px-3 py-1.5 text-sm",
            isOwn
              ? "bg-brand text-white rounded-tr-sm"
              : "bg-overlay text-text-1 rounded-tl-sm",
          )}
        >
          <p className="break-words whitespace-pre-wrap">{message.text}</p>
        </div>
      </div>
    </motion.div>
  );
}
