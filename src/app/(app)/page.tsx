import type { Metadata } from "next";
import { LayoutDashboard } from "lucide-react";
import { EmptyState } from "@/shared/ui/empty-state";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" description="Your month at a glance." />
      <EmptyState
        icon={LayoutDashboard}
        title="Nothing to show yet"
        description="Once you add expenses and goals, your monthly summary will appear here."
      />
    </>
  );
}
