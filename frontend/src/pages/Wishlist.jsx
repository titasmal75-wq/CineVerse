import { FiGift } from "react-icons/fi";
import { useWishlist } from "../context/useWishlist.js";
import CollectionShell from "../components/CollectionShell";

export default function Wishlist() {
  const { wishlist, isLoading, error, clearWishlist } = useWishlist();

  return (
    <CollectionShell
      eyebrow="MOVIES ON YOUR RADAR"
      title="Wishlist"
      subtitle="Upcoming releases, dream picks, and movies you cannot wait to experience."
      pillIcon={FiGift}
      pillVariant="cyan"
      items={wishlist}
      isLoading={isLoading}
      error={error}
      onClear={clearWishlist}
      emptyTitle="Your wishlist is empty"
      emptyMessage="Tap the gift icon on any movie card, detail page, or ML recommendation to add it to your wishlist."
      searchPlaceholder="Filter your wishlist..."
      guestBannerText="Sign in to save and sync your Wishlist across devices."
    />
  );
}
