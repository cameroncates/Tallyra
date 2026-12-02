/**
 * Full-screen views opened from a page (like the year view): no sidebar or tab bar,
 * just the view, sliding in over the canvas.
 */
export default function FocusLayout({ children }: LayoutProps<"/">) {
  return (
    <main
      id="main-content"
      className="bg-canvas animate-page-enter min-h-dvh motion-reduce:animate-none"
    >
      {children}
    </main>
  );
}
