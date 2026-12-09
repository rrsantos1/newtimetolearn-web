import { useEffect, useRef } from "react";

interface PendingUploadGuard {
  containerRef: React.RefObject<HTMLDivElement | null>;
  setUploading: (uploading: boolean) => void;
}

export function useBlockSubmitDuringUpload(message: string): PendingUploadGuard {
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
  }, [message]);

  function setUploading(uploading: boolean): void {
    uploadingRef.current = uploading;
  }

  return { containerRef, setUploading };
}
