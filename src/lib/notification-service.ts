// =====================================================================
// TournamentHub Pro — Notification service (Socket.IO + Push)
// =====================================================================
//
// Wallet-related events are sent ONLY to the affected authenticated user.
// We never broadcast wallet events globally (per spec).
//
// Each user joins a Socket.IO room named `user:<userId>` on connect.
// This service emits events to that room only.
//
// Push notifications are sent via the platform's push gateway (FCM/APNs)
// using the user's device tokens. The token registry is stored in the
// DeviceToken table (added by future migration).
//
// Events emitted:
//   - wallet.deposit.success       — deposit credited
//   - wallet.withdrawal.approved   — admin approved withdrawal
//   - wallet.withdrawal.rejected   — admin rejected withdrawal
//   - wallet.tournament.prize      — tournament prize credited
//   - wallet.admin.adjustment      — admin credited/debited wallet
// =====================================================================

import { serverLogger } from "./logger";

// ---------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------

export interface WalletNotificationPayload {
  userId: string;
  event:
    | "wallet.deposit.success"
    | "wallet.withdrawal.approved"
    | "wallet.withdrawal.rejected"
    | "wallet.tournament.prize"
    | "wallet.admin.adjustment";
  title: string;
  body: string;
  data?: Record<string, string | number | boolean>;
  // Snapshot of the new wallet state (sent so the client can update UI
  // without an extra fetch)
  wallet?: {
    availableCoins: number; // rupees (converted from paisa)
    heldCoins: number;
  };
}

// ---------------------------------------------------------------------
// Socket.IO integration
// ---------------------------------------------------------------------
//
// The Socket.IO server instance is set by the app's HTTP server on
// boot. In Next.js, this lives in a custom server.js or a separate
// Socket.IO service. The `setSocketIoServer` function is called once
// during bootstrap.
//
// If Socket.IO is not configured (e.g. during testing), notifications
// are logged but not sent over the wire. This keeps the wallet service
// fully functional without a real Socket.IO server.

interface SocketIoServerLike {
  to: (room: string) => {
    emit: (event: string, data: any) => void;
  };
}

let ioServer: SocketIoServerLike | null = null;

export function setSocketIoServer(server: SocketIoServerLike | null): void {
  ioServer = server;
  serverLogger.info("socket_io_server_configured", {
    configured: server !== null,
  });
}

// ---------------------------------------------------------------------
// Push notification integration (FCM/APNs)
// ---------------------------------------------------------------------
//
// The push gateway is abstracted via a simple interface so we can swap
// providers (Firebase Admin SDK, OneSignal, etc.) without touching the
// wallet service.

interface PushGateway {
  send(userId: string, title: string, body: string, data?: Record<string, any>): Promise<void>;
}

let pushGateway: PushGateway | null = null;

export function setPushGateway(gateway: PushGateway | null): void {
  pushGateway = gateway;
  serverLogger.info("push_gateway_configured", {
    configured: gateway !== null,
  });
}

// ---------------------------------------------------------------------
// Core send function
// ---------------------------------------------------------------------

/**
 * Send a wallet event to a single user.
 *
 * Delivery:
 *   1. Socket.IO — real-time push to the user's connected devices
 *      (if they have an active socket connection)
 *   2. Push notification — FCM/APNs delivery for offline devices
 *   3. Database — a Notification row is created so the user can see
 *      it in their in-app notifications list later
 *
 * Failure handling:
 *   - Socket.IO emit is fire-and-forget; if the user is offline, the
 *     event is simply not delivered (no error)
 *   - Push gateway failures are logged but don't fail the wallet op
 *   - DB notification creation failures are logged but don't fail the
 *     wallet op (the financial transaction already committed)
 *
 * ALL delivery is best-effort AFTER the wallet transaction has committed.
 * We never block or roll back a financial operation due to notification
 * failure.
 */
export async function notifyUser(payload: WalletNotificationPayload): Promise<void> {
  const room = `user:${payload.userId}`;

  // 1. Socket.IO real-time emit — via Redis pub/sub so the separate
  //    Socket.IO server process picks it up and forwards to the user's
  //    room. If Redis is unavailable OR the in-process ioServer is set
  //    (testing), fall back to direct emit.
  try {
    const eventData = {
      title: payload.title,
      body: payload.body,
      data: payload.data,
      wallet: payload.wallet,
      timestamp: new Date().toISOString(),
    };

    if (ioServer) {
      // Direct in-process emit (testing or single-process mode)
      ioServer.to(room).emit(payload.event, eventData);
    } else {
      // Publish to Redis — the Socket.IO server subscribes and forwards
      const { redis } = await import("./redis");
      if (redis) {
        await redis.publish(
          "wallet:notifications",
          JSON.stringify({
            userId: payload.userId,
            event: payload.event,
            data: eventData,
          }),
        );
      }
    }
  } catch (err: any) {
    serverLogger.warn("socket_io_emit_failed", {
      userId: payload.userId,
      event: payload.event,
      message: err.message,
    });
  }

  // 2. Push notification (FCM/APNs)
  try {
    if (pushGateway) {
      await pushGateway.send(payload.userId, payload.title, payload.body, payload.data);
    }
  } catch (err: any) {
    serverLogger.warn("push_notification_failed", {
      userId: payload.userId,
      event: payload.event,
      message: err.message,
    });
  }

  // 3. Persist to notifications table (so user sees it in-app)
  // Done in a separate try/catch so notification DB failures don't
  // propagate up to the wallet service.
  try {
    // Lazy import to avoid circular dependency at module load time
    const { db } = await import("./db");
    await db.notification.create({
      data: {
        userId: payload.userId,
        type: mapEventToNotificationType(payload.event),
        title: payload.title,
        body: payload.body,
        isRead: false,
        priority: "NORMAL",
        actionLabel: getActionLabel(payload.event),
        actionView: getActionView(payload.event),
        actionParams: payload.data as any,
      },
    });
  } catch (err: any) {
    serverLogger.warn("notification_persist_failed", {
      userId: payload.userId,
      event: payload.event,
      message: err.message,
    });
  }
}

function mapEventToNotificationType(
  event: WalletNotificationPayload["event"],
): "WALLET" | "WITHDRAWAL" | "TOURNAMENT" {
  switch (event) {
    case "wallet.deposit.success":
    case "wallet.admin.adjustment":
      return "WALLET";
    case "wallet.withdrawal.approved":
    case "wallet.withdrawal.rejected":
      return "WITHDRAWAL";
    case "wallet.tournament.prize":
      return "TOURNAMENT";
  }
}

function getActionLabel(event: WalletNotificationPayload["event"]): string | undefined {
  switch (event) {
    case "wallet.deposit.success":
      return "View Wallet";
    case "wallet.withdrawal.approved":
    case "wallet.withdrawal.rejected":
      return "View Withdrawals";
    case "wallet.tournament.prize":
      return "View Tournament";
    case "wallet.admin.adjustment":
      return "View Wallet";
  }
}

function getActionView(event: WalletNotificationPayload["event"]): string | undefined {
  switch (event) {
    case "wallet.deposit.success":
    case "wallet.admin.adjustment":
      return "wallet";
    case "wallet.withdrawal.approved":
    case "wallet.withdrawal.rejected":
      return "wallet";
    case "wallet.tournament.prize":
      return "tournament-detail";
  }
}
