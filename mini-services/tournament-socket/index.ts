import { createServer } from "http";
import { Server } from "socket.io";

const httpServer = createServer();
const io = new Server(httpServer, {
  // DO NOT change the path — Caddy uses it to forward to the correct port
  path: "/",
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
  pingTimeout: 60000,
  pingInterval: 25000,
});

// ============================================================
// In-memory state — mirrors the frontend's tournament state
// ============================================================

interface TournamentState {
  id: string;
  name: string;
  game: string;
  gameIcon: string;
  gamePrimaryColor: string;
  currentParticipants: number;
  maxParticipants: number;
  status: "registration_open" | "registration_closed" | "live" | "completed" | "cancelled";
  prizePool: number;
  entryFee: number;
  startTime: string;
}

const TOURNAMENTS: TournamentState[] = [
  {
    id: "t1", name: "Free Fire MAX — Pro League Season 4", game: "Free Fire MAX", gameIcon: "🔥", gamePrimaryColor: "#FFD700",
    currentParticipants: 100, maxParticipants: 100, status: "live", prizePool: 8910, entryFee: 99,
    startTime: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
  },
  {
    id: "t5", name: "Weekend Warrior — Free Fire MAX Squad", game: "Free Fire MAX", gameIcon: "🔥", gamePrimaryColor: "#FFD700",
    currentParticipants: 78, maxParticipants: 100, status: "registration_open", prizePool: 13410, entryFee: 149,
    startTime: new Date(Date.now() + 2 * 3600 * 1000).toISOString(),
  },
  {
    id: "t6", name: "BGMI Duo Domination", game: "BGMI", gameIcon: "🎮", gamePrimaryColor: "#FF6B35",
    currentParticipants: 32, maxParticipants: 50, status: "registration_open", prizePool: 3555, entryFee: 79,
    startTime: new Date(Date.now() + 3.5 * 3600 * 1000).toISOString(),
  },
  {
    id: "t7", name: "Free Fire MAX Clash Cup", game: "Free Fire MAX", gameIcon: "🔥", gamePrimaryColor: "#FFD700",
    currentParticipants: 12, maxParticipants: 50, status: "registration_open", prizePool: 1755, entryFee: 39,
    startTime: new Date(Date.now() + 5 * 3600 * 1000).toISOString(),
  },
  {
    id: "t10", name: "Ludo King Mega Cup", game: "Ludo King", gameIcon: "🎲", gamePrimaryColor: "#E74C3C",
    currentParticipants: 67, maxParticipants: 100, status: "registration_open", prizePool: 1710, entryFee: 19,
    startTime: new Date(Date.now() + 1 * 3600 * 1000).toISOString(),
  },
  {
    id: "t13", name: "Ludo King Quick Cup", game: "Ludo King", gameIcon: "🎲", gamePrimaryColor: "#E74C3C",
    currentParticipants: 22, maxParticipants: 50, status: "registration_open", prizePool: 450, entryFee: 10,
    startTime: new Date(Date.now() + 4 * 3600 * 1000).toISOString(),
  },
  {
    id: "t18", name: "Free Fire MAX Late Night Lobby", game: "Free Fire MAX", gameIcon: "🔥", gamePrimaryColor: "#FFD700",
    currentParticipants: 14, maxParticipants: 50, status: "registration_open", prizePool: 1305, entryFee: 29,
    startTime: new Date(Date.now() + 0.5 * 3600 * 1000).toISOString(),
  },
];

// Per-tournament room subscribers
const tournamentRooms = new Map<string, Set<string>>();

// Connected clients
const connectedClients = new Map<string, { socketId: string; joinedTournaments: Set<string> }>();

io.on("connection", (socket) => {
  console.log(`[socket] Client connected: ${socket.id}`);
  connectedClients.set(socket.id, { socketId: socket.id, joinedTournaments: new Set() });

  // Send current state snapshot
  socket.emit("connected", {
    message: "Connected to TournamentHub real-time service",
    clientId: socket.id,
    onlineCount: connectedClients.size,
    tournaments: TOURNAMENTS.filter((t) => t.status === "registration_open" || t.status === "live"),
  });

  // Online count broadcast
  io.emit("online_count", { count: connectedClients.size });

  // Join a tournament's room to receive slot updates for that tournament
  socket.on("join_tournament_room", (data: { tournamentId: string }) => {
    const { tournamentId } = data;
    if (!tournamentId) return;
    socket.join(`tournament:${tournamentId}`);

    if (!tournamentRooms.has(tournamentId)) {
      tournamentRooms.set(tournamentId, new Set());
    }
    tournamentRooms.get(tournamentId)!.add(socket.id);

    const client = connectedClients.get(socket.id);
    if (client) client.joinedTournaments.add(tournamentId);

    const tournament = TOURNAMENTS.find((t) => t.id === tournamentId);
    socket.emit("room_joined", {
      tournamentId,
      tournament: tournament,
      onlineInRoom: tournamentRooms.get(tournamentId)?.size || 1,
    });

    console.log(`[socket] ${socket.id} joined room tournament:${tournamentId} (${tournamentRooms.get(tournamentId)?.size} online)`);
  });

  socket.on("leave_tournament_room", (data: { tournamentId: string }) => {
    const { tournamentId } = data;
    socket.leave(`tournament:${tournamentId}`);
    tournamentRooms.get(tournamentId)?.delete(socket.id);
    const client = connectedClients.get(socket.id);
    if (client) client.joinedTournaments.delete(tournamentId);
    console.log(`[socket] ${socket.id} left room tournament:${tournamentId}`);
  });

  // ============================================================
  // CHAT — per-tournament chat messages
  // ============================================================
  socket.on("chat_message", (data: { tournamentId: string; userId: string; userName: string; userAvatarColor: string; text: string }) => {
    const { tournamentId, userId, userName, userAvatarColor, text } = data;
    if (!tournamentId || !userId || !text || !userName) return;
    // Basic validation + length cap
    const cleanText = String(text).slice(0, 500).trim();
    if (cleanText.length === 0) return;

    const message = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      tournamentId,
      userId,
      userName,
      userAvatarColor: userAvatarColor || "#7C3AED",
      text: cleanText,
      createdAt: new Date().toISOString(),
      isSystem: false,
    };

    // Broadcast to everyone in the tournament room (including sender for confirmation)
    io.to(`tournament:${tournamentId}`).emit("chat_message", message);
    console.log(`[chat] ${userName} in ${tournamentId}: ${cleanText.slice(0, 60)}`);
  });

  // Request recent chat history for a tournament (mock: just emit a welcome system message)
  socket.on("chat_history", (data: { tournamentId: string }) => {
    const { tournamentId } = data;
    if (!tournamentId) return;
    const tournament = TOURNAMENTS.find((t) => t.id === tournamentId);
    if (!tournament) return;

    // Send a few seeded historical messages
    const history = [
      {
        id: `hist-${tournamentId}-1`,
        tournamentId,
        userId: "system",
        userName: "TournamentHub",
        userAvatarColor: "#7C3AED",
        text: `Welcome to the ${tournament.name} chat room! Be respectful and follow community guidelines.`,
        createdAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
        isSystem: true,
      },
      {
        id: `hist-${tournamentId}-2`,
        tournamentId,
        userId: "u_bot1",
        userName: "Phoenix_AK",
        userAvatarColor: "#F59E0B",
        text: "GG everyone, ready for the match? 🔥",
        createdAt: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
        isSystem: false,
      },
      {
        id: `hist-${tournamentId}-3`,
        tournamentId,
        userId: "u_bot2",
        userName: "GhostSniper",
        userAvatarColor: "#3B82F6",
        text: "Let's go! Practicing my aim in custom room.",
        createdAt: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
        isSystem: false,
      },
      {
        id: `hist-${tournamentId}-4`,
        tournamentId,
        userId: "u_bot3",
        userName: "VenomX",
        userAvatarColor: "#EF4444",
        text: "Anyone want to duo up after this? 👀",
        createdAt: new Date(Date.now() - 3 * 60 * 1000).toISOString(),
        isSystem: false,
      },
    ];
    socket.emit("chat_history", { tournamentId, messages: history });
  });

  socket.on("disconnect", () => {
    const client = connectedClients.get(socket.id);
    if (client) {
      // Remove from all tournament rooms
      client.joinedTournaments.forEach((tid) => {
        tournamentRooms.get(tid)?.delete(socket.id);
      });
    }
    connectedClients.delete(socket.id);
    io.emit("online_count", { count: connectedClients.size });
    console.log(`[socket] Client disconnected: ${socket.id} (${connectedClients.size} online)`);
  });

  socket.on("error", (error) => {
    console.error(`[socket] Error (${socket.id}):`, error);
  });
});

// ============================================================
// Simulated real-time events
// Every 6-12 seconds, a random open tournament gets a new participant
// ============================================================

function simulateSlotJoin() {
  const candidates = TOURNAMENTS.filter(
    (t) => t.status === "registration_open" && t.currentParticipants < t.maxParticipants,
  );
  if (candidates.length === 0) return;

  const target = candidates[Math.floor(Math.random() * candidates.length)];
  target.currentParticipants += 1;

  const wasFull = target.currentParticipants >= target.maxParticipants;
  if (wasFull) {
    target.status = "registration_closed";
  }

  const payload = {
    tournamentId: target.id,
    name: target.name,
    current: target.currentParticipants,
    max: target.maxParticipants,
    remaining: target.maxParticipants - target.currentParticipants,
    status: target.status,
    timestamp: Date.now(),
  };

  // Emit to the specific tournament room
  io.to(`tournament:${target.id}`).emit("slot_updated", payload);

  // Also emit a global "live activity" event for the home feed
  io.emit("live_activity", {
    type: "slot_filled",
    tournamentId: target.id,
    tournamentName: target.name,
    game: target.game,
    gameIcon: target.gameIcon,
    gamePrimaryColor: target.gamePrimaryColor,
    current: target.currentParticipants,
    max: target.maxParticipants,
    timestamp: Date.now(),
  });

  if (wasFull) {
    io.emit("tournament_full", {
      tournamentId: target.id,
      name: target.name,
      timestamp: Date.now(),
    });
    console.log(`[simulator] Tournament ${target.id} (${target.name}) is now FULL`);
  }

  console.log(
    `[simulator] ${target.gameIcon} ${target.name}: ${target.currentParticipants}/${target.maxParticipants} slots`,
  );
}

// Start the simulator
setInterval(simulateSlotJoin, 7000);

// Occasional "user joined" / "user left" simulation for online count realism
setInterval(() => {
  // Don't actually disconnect anyone — just simulate a fluctuation
  // (Real connections are tracked above; this is just for live activity feed)
  if (Math.random() < 0.3) {
    io.emit("live_activity", {
      type: "user_joined",
      timestamp: Date.now(),
    });
  }
}, 15000);

// ============================================================
// Chat simulator — occasionally post bot messages to active tournament rooms
// ============================================================
const BOT_CHATTER = [
  { name: "Phoenix_AK", color: "#F59E0B" },
  { name: "GhostSniper", color: "#3B82F6" },
  { name: "VenomX", color: "#EF4444" },
  { name: "ShadowQueen", color: "#9B59B6" },
  { name: "DragonSlayer", color: "#10B981" },
  { name: "NoobMaster69", color: "#F97316" },
  { name: "AcePilot", color: "#06B6D4" },
  { name: "IronWolf", color: "#84CC16" },
];
const BOT_MESSAGES = [
  "GG everyone! 🔥",
  "Who's ready for the match?",
  "Last match was intense 😤",
  "Let's go!! 💪",
  "Anyone want to squad up next?",
  "That clutch was insane 🎯",
  "I just got a chicken dinner 🍗",
  "Lobby looking strong today",
  "GG WP",
  "Watching the bracket — semis gonna be tough",
  "Who's streaming this?",
  "Pushing rank after this tourney",
  "Mythic rank incoming 🏆",
  " anyone got tips for the final circle?",
  "Headshot practice paying off 💥",
  "That was a close one!",
  "Respect to all opponents 🙏",
  "Lag spike cost me the round 😩",
  "Clutch or kick amirite",
  "Region lock when?? 🤔",
];

function simulateChatMessage() {
  // Only emit if there are viewers in some tournament room
  const roomsWithViewers = Array.from(tournamentRooms.entries()).filter(
    ([, sockets]) => sockets.size > 0,
  );
  if (roomsWithViewers.length === 0) return;

  const [tournamentId] = roomsWithViewers[Math.floor(Math.random() * roomsWithViewers.length)];
  const bot = BOT_CHATTER[Math.floor(Math.random() * BOT_CHATTER.length)];
  const text = BOT_MESSAGES[Math.floor(Math.random() * BOT_MESSAGES.length)];

  const message = {
    id: `botmsg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    tournamentId,
    userId: `bot-${bot.name}`,
    userName: bot.name,
    userAvatarColor: bot.color,
    text,
    createdAt: new Date().toISOString(),
    isSystem: false,
  };

  io.to(`tournament:${tournamentId}`).emit("chat_message", message);
  console.log(`[chat-sim] ${bot.name} in ${tournamentId}: ${text}`);
}

// Fire a bot message every 12-25s in a random room that has viewers
setInterval(simulateChatMessage, 12000);

const PORT = 3003;
httpServer.listen(PORT, () => {
  console.log(`[socket.io] TournamentHub real-time service running on port ${PORT}`);
  console.log(`[socket.io] Simulator active — emitting slot updates every ~7s`);
});

// Graceful shutdown
process.on("SIGTERM", () => {
  console.log("[socket.io] Received SIGTERM, shutting down...");
  io.close(() => {
    httpServer.close(() => process.exit(0));
  });
});

process.on("SIGINT", () => {
  console.log("[socket.io] Received SIGINT, shutting down...");
  io.close(() => {
    httpServer.close(() => process.exit(0));
  });
});
