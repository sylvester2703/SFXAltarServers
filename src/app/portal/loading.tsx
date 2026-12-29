export default function PortalLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading portal content">
      <div className="border-b border-warmgrey-border pb-4 space-y-2">
        <div className="h-3 w-36 bg-warmgrey-border/60 animate-pulse" />
        <div className="h-8 w-64 bg-warmgrey-border/60 animate-pulse" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="h-24 bg-white border border-warmgrey-border animate-pulse" />
        <div className="h-24 bg-white border border-warmgrey-border animate-pulse" />
        <div className="h-24 bg-white border border-warmgrey-border animate-pulse" />
      </div>
      <div className="h-64 bg-white border border-warmgrey-border animate-pulse" />
    </div>
  );
}
