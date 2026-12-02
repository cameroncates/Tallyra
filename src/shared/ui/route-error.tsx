"use client";

import { RotateCw, TriangleAlert } from "lucide-react";
import { Button } from "@/shared/ui/button";

/** A route's error screen: says what happened and offers to try again. */
export function RouteError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <section
      role="alert"
      className="border-border bg-surface flex flex-col items-center gap-4 rounded-[18px] border px-6 py-16 text-center"
    >
      <span className="bg-attention-soft text-attention flex size-14 items-center justify-center rounded-2xl">
        <TriangleAlert className="size-7" aria-hidden="true" />
      </span>
      <div className="flex max-w-sm flex-col gap-1">
        <h2 className="font-display text-xl font-semibold">
          Something went wrong
        </h2>
        <p className="text-muted text-[15px]">
          This page couldn&apos;t be loaded. Your data is safe — please try
          again.
        </p>
      </div>
      <Button onClick={() => retry()}>
        <RotateCw className="size-4" aria-hidden="true" />
        Try again
      </Button>
    </section>
  );
}
