export default function PublicLoading() {
  return (
    <div className="min-h-screen bg-ivory flex flex-col" aria-busy="true" aria-label="Loading page">
      <div className="h-24 bg-white border-b border-warmgrey-border" />
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-12 space-y-6">
        <div className="h-4 w-48 bg-warmgrey-border/60 animate-pulse" />
        <div className="h-10 w-3/4 max-w-lg bg-warmgrey-border/60 animate-pulse" />
        <div className="h-40 w-full bg-white border border-warmgrey-border animate-pulse" />
      </main>
    </div>
  );
}
