import { useEffect, useRef, useState } from "react";
import { RotateCcw, Save } from "lucide-react";
import Image from "next/image";
import { useTranslation } from "@/hooks/useTranslation";
import { getNotebookAttachmentUrl } from "../services/notebookService";

interface NotebookAttachmentImageProps {
  relationshipId: string;
  entryId: string;
  fileName: string;
  initialWidth?: number;
  canResize?: boolean;
  priority?: boolean;
  resizeOpen?: boolean;
  onCancelResize?: () => void;
  onSaveWidth?: (width: number) => Promise<void>;
}

export function NotebookAttachmentImage({
  relationshipId,
  entryId,
  fileName,
  initialWidth = 100,
  canResize = false,
  priority = false,
  resizeOpen = false,
  onCancelResize,
  onSaveWidth,
}: NotebookAttachmentImageProps) {
  const { t } = useTranslation();
  const [src, setSrc] = useState<string | null>(null);
  const [shouldLoad, setShouldLoad] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const [hasError, setHasError] = useState(false);
  const [savedWidth, setSavedWidth] = useState(initialWidth);
  const [draftWidth, setDraftWidth] = useState(initialWidth);
  const [isSavingWidth, setIsSavingWidth] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    const element = containerRef.current;
    if (!element || shouldLoad) return;

    if (priority) {
      setShouldLoad(true);
      return;
    }

    if (typeof IntersectionObserver === "undefined") {
      let isActive = true;

      void Promise.resolve().then(() => {
        if (isActive) setShouldLoad(true);
      });

      return () => {
        isActive = false;
      };
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setShouldLoad(true);
        observer.disconnect();
      },
      { rootMargin: "250px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [priority, shouldLoad]);

  useEffect(() => {
    if (!shouldLoad) return;

    let isMounted = true;

    void getNotebookAttachmentUrl(relationshipId, entryId)
      .then((downloadUrl) => {
        if (isMounted) setSrc(downloadUrl);
      })
      .catch(() => {
        if (isMounted) setHasError(true);
      });

    return () => {
      isMounted = false;
    };
  }, [entryId, relationshipId, shouldLoad]);

  if (hasError) {
    return (
      <p ref={containerRef} className="p-3 text-xs text-red-700">
        {t("notebook.imageLoadFailed")}
      </p>
    );
  }

  if (!src) {
    return (
      <div
        ref={containerRef}
        className="flex aspect-video w-full items-center justify-center rounded-lg bg-[#eee5d3] text-xs text-[#76694f]"
        aria-label={t("notebook.imageLazyLabel")}
      >
        {shouldLoad ? t("notebook.loadingImage") : t("notebook.imageOnScroll")}
      </div>
    );
  }

  const hasWidthChanges = draftWidth !== savedWidth;

  async function saveDisplayWidth(): Promise<void> {
    if (!onSaveWidth || !hasWidthChanges || isSavingWidth) return;
    setIsSavingWidth(true);
    setSaveError("");
    try {
      await onSaveWidth(draftWidth);
      setSavedWidth(draftWidth);
      onCancelResize?.();
    } catch {
      setSaveError(t("notebook.imageResizeFailed"));
    } finally {
      setIsSavingWidth(false);
    }
  }

  function cancelWidthChanges(): void {
    setDraftWidth(savedWidth);
    setSaveError("");
    onCancelResize?.();
  }

  return (
    <div ref={containerRef} className="w-full">
      <div className="mx-auto" style={{ width: `${draftWidth}%` }}>
        <div className="relative aspect-video max-h-72 w-full overflow-hidden rounded-lg">
          <Image
            src={src}
            alt={fileName}
            fill
            unoptimized
            loading={priority ? "eager" : "lazy"}
            sizes="(max-width: 768px) 90vw, 40vw"
            className="object-contain" quality={95}
          />
        </div>
      </div>

      {canResize && resizeOpen && onSaveWidth && (
        <div className="mt-2 grid w-full min-w-0 grid-cols-1 gap-2 rounded-lg border border-[#d8c9a9] bg-white/90 p-2">
          <label className="grid w-full min-w-0 grid-cols-[auto_minmax(0,1fr)_2.5rem] items-center gap-2 text-xs font-medium text-[#66583e]">
            <span className="shrink-0">{t("notebook.size")}</span>
            <input
              type="range"
              min={25}
              max={100}
              step={5}
              value={draftWidth}
              onChange={(event) => {
                setDraftWidth(Number(event.target.value));
                setSaveError("");
              }}
              aria-label={t("notebook.imageWidth")}
              className="block h-6 w-full min-w-0 cursor-pointer touch-pan-x accent-[#8b6b2e]"
            />
            <span className="w-10 text-right tabular-nums">{draftWidth}%</span>
          </label>
          <div className="flex w-full items-center justify-end gap-1">
            <button
              type="button"
              onClick={cancelWidthChanges}
              disabled={!hasWidthChanges || isSavingWidth}
              className="inline-flex min-h-8 items-center gap-1 rounded-md border border-[#c8b994] bg-white px-2 text-xs font-semibold text-[#51452f] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RotateCcw size={13} aria-hidden="true" />
              {t("notebook.cancel")}
            </button>
            <button
              type="button"
              onClick={() => void saveDisplayWidth()}
              disabled={isSavingWidth || !hasWidthChanges}
              className="inline-flex min-h-8 items-center gap-1 rounded-md border border-[#c8b994] bg-[#fffdf5] px-2 text-xs font-semibold text-[#51452f] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Save size={13} aria-hidden="true" />
              {isSavingWidth ? t("notebook.saving") : t("notebook.save")}
            </button>
          </div>
          {saveError && (
            <p role="alert" className="w-full text-xs text-red-700">
              {saveError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}