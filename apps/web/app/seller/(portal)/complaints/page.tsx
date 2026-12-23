import { SellerComplaintsLive } from "@/components/seller/seller-complaints-live";

export default function SellerComplaintsPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-bold">Complaints</h1>
        <p className="mt-1 text-muted-foreground">
          Respond to customer complaints addressed to your store.
        </p>
      </div>
      <SellerComplaintsLive />
    </div>
  );
}
