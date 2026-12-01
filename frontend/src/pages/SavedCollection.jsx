import { useState } from "react";
import { FiLayers, FiHeart, FiBookmark } from "react-icons/fi";
import { useSavedMovies } from "../context/useSavedMovies.js";
import CollectionShell from "../components/CollectionShell";

const TAB_META = {
  all: {
    title: "Saved Movies",
    subtitle: "Your Favourites and Watchlist merged together in one place.",
    icon: FiLayers,
    variant: "default",
    emptyTitle: "No saved movies yet",
    emptyMessage: "Tap the heart or bookmark icon on any movie to build your Favourites & Watchlist."
  },
  favourites: {
    title: "Favourites",
    subtitle: "Movies you loved and marked with a heart.",
    icon: FiHeart,
    variant: "rose",
    emptyTitle: "No favourites yet",
    emptyMessage: "Tap the heart icon on any movie card or detail page to save your all-time favourites."
  },
  watchlist: {
    title: "Watchlist",
    subtitle: "Movies queued up for your next movie night.",
    icon: FiBookmark,
    variant: "violet",
    emptyTitle: "Your watchlist is empty",
    emptyMessage: "Tap the bookmark icon on any movie to queue it up to watch later."
  }
};

export default function SavedCollection({ defaultTab = "all" }) {
  const {
    favourites,
    watchlist,
    mergedSaved,
    isLoading,
    error,
    clearList,
    clearSavedCollection
  } = useSavedMovies();
  const [activeTab, setActiveTab] = useState(defaultTab);

  const meta = TAB_META[activeTab] || TAB_META.all;

  const currentItems =
    activeTab === "favourites"
      ? favourites
      : activeTab === "watchlist"
      ? watchlist
      : mergedSaved;

  const handleClear = async () => {
    if (activeTab === "favourites") return clearList("favourites");
    if (activeTab === "watchlist") return clearList("watchlist");
    return clearSavedCollection();
  };

  const tabs = [
    { id: "all", label: "All Saved", icon: FiLayers, count: mergedSaved.length },
    { id: "favourites", label: "Favourites", icon: FiHeart, count: favourites.length },
    { id: "watchlist", label: "Watchlist", icon: FiBookmark, count: watchlist.length }
  ];

  return (
    <CollectionShell
      eyebrow="FAVOURITES & WATCHLIST"
      title={meta.title}
      subtitle={meta.subtitle}
      pillIcon={meta.icon}
      pillVariant={meta.variant}
      items={currentItems}
      isLoading={isLoading}
      error={error}
      onClear={handleClear}
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      emptyTitle={meta.emptyTitle}
      emptyMessage={meta.emptyMessage}
      searchPlaceholder="Filter your saved collection..."
      guestBannerText="You are browsing as a guest. Sign in to sync your Favourites & Watchlist across devices."
    />
  );
}
