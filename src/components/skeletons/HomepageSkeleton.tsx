import { Skeleton } from "@/components/ui/skeleton";

export const HomepageSkeleton = () => {
    return (
        <div
            role="status"
            aria-busy="true"
            aria-label="Memuat beranda"
            className="container mx-auto space-y-10 px-4 py-6 md:space-y-14 md:py-10"
        >
            {/* Hero */}
            <section className="mx-auto flex max-w-3xl flex-col items-center">
                <Skeleton className="mb-4 h-10 w-3/4 md:w-1/2" />
                <Skeleton className="mb-4 h-8 w-2/3 md:w-1/3" />
                <Skeleton className="mb-6 h-20 w-full md:w-3/4" />
                <Skeleton className="h-16 w-56 rounded-2xl" />
            </section>

            {/* Jadwal sholat + kegiatan terdekat */}
            <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
                {[1, 2].map((i) => (
                    <div key={i} className="rounded-xl border border-border bg-card p-4 md:p-6">
                        <Skeleton className="mb-4 h-6 w-1/2" />
                        <Skeleton className="mb-3 h-12 w-full" />
                        <Skeleton className="h-16 w-full" />
                    </div>
                ))}
            </div>

            {/* Welcome message */}
            <section className="flex flex-col items-center rounded-2xl border-2 border-border bg-card p-6 md:p-8">
                <Skeleton className="mb-4 h-12 w-12 rounded-full" />
                <Skeleton className="mb-4 h-7 w-1/3" />
                <Skeleton className="h-24 w-full md:w-2/3" />
            </section>
        </div>
    );
};
