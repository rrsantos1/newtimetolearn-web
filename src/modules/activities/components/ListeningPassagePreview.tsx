import type { ReactNode } from "react";
export interface PassagePreviewBlank {
  id: string;
  startOffset: number;
  endOffset: number;
}

interface ListeningPassagePreviewProps {
  text: string;
  blanks: PassagePreviewBlank[];
}

export function ListeningPassagePreview({
  text,
  blanks,
}: Readonly<ListeningPassagePreviewProps>) {
  const content: ReactNode[] = [];
  let cursor = 0;

  [...blanks]
    .sort((first, second) => first.startOffset - second.startOffset)
    .forEach((blank, index) => {
      if (
        blank.startOffset < cursor
        || blank.endOffset > text.length
        || blank.startOffset >= blank.endOffset
      ) {
        return;
      }

      content.push(
        <span key={`preview-text-${blank.id}`} className="whitespace-pre-wrap">
          {text.slice(cursor, blank.startOffset)}
        </span>,
        <span
          key={`preview-blank-${blank.id}`}
          role="img"
          aria-label={`Lacuna ${index + 1}`}
          className="mx-1 inline-flex min-h-8 min-w-24 items-center justify-center rounded-md border-b-2 border-primary bg-primary/5 px-3 align-baseline text-sm font-semibold text-primary"
        >
          {" "}
        </span>,
      );
      cursor = blank.endOffset;
    });

  content.push(
    <span key="preview-text-tail" className="whitespace-pre-wrap">
      {text.slice(cursor)}
    </span>,
  );

  return (
    <div className="mt-3 rounded-xl border border-border bg-background p-3 sm:p-4">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
        Prévia da execução
      </p>
      <p className="text-base leading-10 text-dark sm:text-lg">{content}</p>
    </div>
  );
}
