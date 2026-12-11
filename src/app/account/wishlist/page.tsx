import Link from 'next/link';
import { getCustomer } from '@/server/customer-auth';
import GuestWishlist from '@/components/GuestWishlist';
import { getWishlistCards } from '@/server/catalog';
import ProductCard from '@/components/ProductCard';
import { removeFromWishlistAction } from '../actions';

export default async function Wishlist() {
  const c = await getCustomer();
  if (!c) return <GuestWishlist />; // hearts saved in this browser; merged into the account after login
  const items = await getWishlistCards(c.id);
  return (
    <div>
      <h1 className="font-display text-3xl font-semibold">Wishlist</h1>
      {items.length === 0 ? (
        <p className="mt-4 text-ink/70">Nothing saved yet. Tap the heart on any product to save it here. <Link href="/shop" className="text-brand-dark underline">Browse furniture</Link></p>
      ) : (
        <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((p) => (
            <li key={p.id}>
              <ProductCard p={p} />
              <form action={removeFromWishlistAction.bind(null, p.id)} className="mt-2 text-right"><button className="min-h-11 text-sm text-ink/70 underline hover:text-red-700">Remove from wishlist</button></form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
