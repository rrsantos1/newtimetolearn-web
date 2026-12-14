import { useEffect, type ReactNode } from "react";

interface BoardGameViewportProps {
  children: ReactNode;
  header: ReactNode;
  footer?: ReactNode;
}

export function BoardGameViewport({
  children,
  header,
  footer,
}: Readonly<BoardGameViewportProps>) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousOverscroll = document.body.style.overscrollBehavior;

    document.body.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";

    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.style.overscrollBehavior = previousOverscroll;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden overscroll-none bg-background">
      <header className="z-10 flex min-h-12 shrink-0 items-center border-b border-border bg-surface px-3 py-2 sm:min-h-14 sm:px-5">
        {header}
      </header>
      <main className="min-h-0 min-w-0 flex-1 overflow-hidden p-2 sm:p-3">
        {children}
      </main>
      {footer && (
        <footer className="z-10 flex shrink-0 items-center border-t border-border bg-surface px-3 py-2 sm:px-5">
          {footer}
        </footer>
      )}
    </div>
  );
}
