import { PrismaClient } from "@prisma/client";

/**
 * One-off data migration: relabel cash-on-delivery orders as `legacy_cod`.
 *
 * COD was withdrawn because the platform has no owned last-mile network and so
 * cannot collect cash at the door. The orders themselves are history and must
 * survive — deleting them would break refunds, tax records and the customer's
 * own order list — so they are relabelled rather than removed. The distinct
 * label keeps them visibly separate from methods still on offer, in the admin
 * and in reporting.
 *
 * Safe to re-run: it only touches rows still labelled `cod`.
 *
 *     npm run db:relabel-cod --workspace apps/api
 */
async function main() {
  const prisma = new PrismaClient();
  try {
    const pending = await prisma.order.count({ where: { paymentMethod: "cod" } });
    if (pending === 0) {
      console.log("No cash-on-delivery orders to relabel — nothing to do.");
      return;
    }

    const orders = await prisma.order.updateMany({
      where: { paymentMethod: "cod" },
      data: { paymentMethod: "legacy_cod" },
    });
    // The parked carts that produced them carry the same label.
    const intents = await prisma.paymentIntent.updateMany({
      where: { provider: "cod" },
      data: { provider: "legacy_cod" },
    });

    console.log(
      `Relabelled ${orders.count} order(s) and ${intents.count} payment intent(s) from "cod" to "legacy_cod".`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Relabelling failed:", err);
  process.exit(1);
});
