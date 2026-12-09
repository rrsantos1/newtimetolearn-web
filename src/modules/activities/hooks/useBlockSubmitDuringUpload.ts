import { useEffect, useRef } from "react";
import type { RefObject } from "react";

interface PendingUploadGuard {
  containerRef: RefObject<HTMLDivElement | null>;
  setUploading: (uploading: boolean) => void;
}

export function useBlockSubmitDuringUpload(): PendingUploadGuard {
  const containerRef = useRef<HTMLDivElement>(null);
  const uploadingRef = useRef(false);

  useEffect(() => {
    const form = containerRef.current?.closest("form");
    if (!form) return;

    function preventSubmit(event: SubmitEvent): void {
      if (!uploadingRef.current) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }

    form.addEventListener("submit", preventSubmit, true);
    return () => form.removeEventListener("submit", preventSubmit, true);
  }, []);

  function setUploading(uploading: boolean): void {
    uploadingRef.current = uploading;
  }

  return { containerRef, setUploading };
}
