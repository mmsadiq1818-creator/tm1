"use client";

import { useState, useEffect } from "react";

/**
 * Returns the current timestamp, updating every `intervalMs` milliseconds.
 * Triggers a re-render of the calling component on each tick.
 *
 * Use this in components that display time-sensitive data (e.g. match status,
 * countdowns) so they stay accurate without manual page refresh.
 *
 * @param intervalMs How often to refresh (default 30s)
 * @returns Current timestamp (Date.now())
 *
 * @example
 * function MatchCard({ match }) {
 *   useNow(30000); // triggers re-render every 30s
 *   const status = getLiveMatchStatus(match); // always accurate
 *   return <span>{status}</span>;
 * }
 */
export function useNow(intervalMs: number = 30000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
