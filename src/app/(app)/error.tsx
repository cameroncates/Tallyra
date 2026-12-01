"use client";

import { RotateCw, TriangleAlert } from "lucide-react";

export default function AppError({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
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
      <button
        type="button"
        onClick={() => retry()}
        className="bg-accent text-on-accent hover:bg-accent-hover flex h-11 items-center gap-2 rounded-xl px-5 text-[15px] font-semibold transition-colors"
      >
        <RotateCw className="size-4" aria-hidden="true" />
        Try again
      </button>
    </section>
  );
}
