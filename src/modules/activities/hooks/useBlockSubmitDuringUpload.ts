import { useEffect, useRef } from "react";
import type { RefObject } from "react";

interface PendingUploadGuard {
  containerRef: RefObject<HTMLDivElement>;
  setUploading: (uploading: boolean) => void;
}

const pendingUploadCounts = new WeakMap<HTMLFormElement, number>();

export function useBlockSubmitDuringUpload(onBlocked?: () => void): PendingUploadGuard {
  const containerRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement | null>(null);
  const isPendingRef = useRef(false);
  const onBlockedRef = useRef(onBlocked);

  useEffect(() => {
    onBlockedRef.current = onBlocked;
  }, [onBlocked]);

  useEffect(() => {
    const nearestForm = containerRef.current?.closest("form");
    if (!nearestForm) return;

    const form: HTMLFormElement = nearestForm;
    formRef.current = form;

    function preventSubmit(event: SubmitEvent): void {
      if ((pendingUploadCounts.get(form) ?? 0) === 0) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      onBlockedRef.current?.();
    }

    form.addEventListener("submit", preventSubmit, true);
    return () => {
      form.removeEventListener("submit", preventSubmit, true);
      if (isPendingRef.current) {
        const count = pendingUploadCounts.get(form) ?? 0;
        pendingUploadCounts.set(form, Math.max(0, count - 1));
        isPendingRef.current = false;
      }
      formRef.current = null;
    };
  }, []);

  function setUploading(uploading: boolean): void {
    const form = formRef.current;
    if (!form || isPendingRef.current === uploading) return;

    const count = pendingUploadCounts.get(form) ?? 0;
    pendingUploadCounts.set(form, Math.max(0, count + (uploading ? 1 : -1)));
    isPendingRef.current = uploading;
  }

  return { containerRef, setUploading };
}
