import { Logo } from "@/shared/ui/logo";

/** Signed-out pages: a centered card on the canvas, without the app shell. */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="animate-page-enter flex w-full max-w-sm flex-col items-center gap-8 motion-reduce:animate-none">
        <Logo />
        <section className="border-border bg-surface flex w-full flex-col gap-6 rounded-[18px] border p-6 sm:p-8">
          {children}
        </section>
      </div>
    </main>
  );
}
