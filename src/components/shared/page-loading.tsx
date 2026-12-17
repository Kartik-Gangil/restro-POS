import { Skeleton } from "@/components/ui/skeleton"

/**
 * Instant placeholder while a dashboard/admin page renders on the server.
 * Without a `loading.tsx`, clicking a sidebar link or an order card looked
 * like it did nothing until the whole server render finished.
 */
export function PageLoading() {
  return (
    <div
      className="flex flex-col gap-6 p-4 lg:p-6"
      role="status"
      aria-live="polite"
      aria-label="Loading"
    >
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="h-64" />
      <span className="sr-only">Loading…</span>
    </div>
  )
}
