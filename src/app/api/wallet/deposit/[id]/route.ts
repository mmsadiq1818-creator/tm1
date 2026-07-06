// =====================================================================
// GET /api/wallet/deposit/[id] — check deposit status
// =====================================================================
//
// Returns the current status of a deposit (for client polling after
// QR code is displayed).
//
// Response:
//   {
//     "depositId": "...",
//     "status": "PENDING" | "COMPLETED" | "FAILED" | "EXPIRED" | "CANCELLED",
//     "amount": 500,            // rupees
//     "paymentReference": "SP-...",
//     "qrCodeData": "...",
//     "createdAt": "2026-...",
//     "expiresAt": "2026-...",
//     "completedAt": "2026-..." | null
//   }
//
// Status meanings:
//   PENDING   — QR generated, waiting for payment
//   COMPLETED — Payment verified, coins credited
//   FAILED    — Payment rejected by Space Pay
//   EXPIRED   — QR expired (5 min timeout), user must generate new QR
//   CANCELLED — User/admin cancelled
// =====================================================================

import { NextResponse } from "next/server";
import { extractAuth, requireAuth } from "@/lib/route-auth";
import { getDepositStatus } from "@/lib/payment-service";
import { PaymentErrors, paymentErrorResponse } from "@/lib/payment-errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await extractAuth(req);
  const authCheck = requireAuth(auth);
  if (authCheck) return authCheck;

  const { id } = await params;
  if (!id) {
    return paymentErrorResponse(PaymentErrors.INVALID_PAYMENT_REFERENCE());
  }

  const status = await getDepositStatus(id, auth.userId!);
  if (!status) {
    return paymentErrorResponse(PaymentErrors.PAYMENT_NOT_FOUND({
      depositId: id,
    }));
  }

  return NextResponse.json(status);
}
