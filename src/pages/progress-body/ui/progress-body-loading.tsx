import { LoadingNotice, PageHeader, Skeleton } from "@/shared/ui";

export function ProgressBodyLoading({ onRetry }: { onRetry?: () => void }) {
  return (
    <section className="flex flex-1 flex-col gap-6 px-5 pb-6 md:px-8" aria-label="Антропометрія">
      <PageHeader className="justify-between gap-3">
        <h1 className="text-xl font-medium tracking-tight">Статистика</h1>
        <div className="flex items-center gap-1" aria-hidden="true">
          <Skeleton className="size-10 rounded-lg" />
          <Skeleton className="size-10 rounded-lg" />
        </div>
      </PageHeader>
      <Skeleton className="h-10 w-full rounded-full sm:w-52" aria-hidden="true" />
      <LoadingNotice onRetry={onRetry} />
      <div className="flex flex-col gap-6" aria-busy="true" aria-hidden="true">
        <Skeleton className="h-72 w-full rounded-xl" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[0, 1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      </div>
    </section>
  );
}
