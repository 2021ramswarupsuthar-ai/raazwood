'use client';
import { useEffect } from 'react';
import { loadWishlist } from '@/lib/wishlist-client';

/** Mounted for logged-in customers: moves hearts saved as a guest in this browser into the account. Shows nothing. */
export default function WishlistSync() {
  useEffect(() => { void loadWishlist(); }, []);
  return null;
}
