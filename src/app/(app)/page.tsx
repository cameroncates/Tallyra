import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardContent } from "@/modules/dashboard/ui/dashboard-content";
import { DashboardSkeleton } from "@/modules/dashboard/ui/dashboard-skeleton";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" description="Your month at a glance." />
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent />
      </Suspense>
    </>
  );
}
