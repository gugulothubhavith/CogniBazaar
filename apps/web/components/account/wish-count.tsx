"use client";

import { useEffect, useState } from "react";
import { selectWishCount, useWishlist } from "@/lib/store/wishlist";

export function WishCount() {
  const n = useWishlist(selectWishCount);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return <>{mounted ? n : 0}</>;
}
