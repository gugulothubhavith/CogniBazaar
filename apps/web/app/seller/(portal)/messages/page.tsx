import { SellerMessagesLive } from "@/components/seller/seller-messages-live";

export default function SellerMessagesPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-bold">Messages</h1>
        <p className="mt-1 text-muted-foreground">
          Direct messages and notices from the CogniBazaar admin team.
        </p>
      </div>
      <SellerMessagesLive />
    </div>
  );
}
