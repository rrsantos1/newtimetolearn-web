import { useCallback, useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "timetolearn:anonymous-activity-participant";

interface StoredParticipant {
  participantId: string;
  studentName: string;
}

export interface ActivityParticipantPayload {
  participantId?: string;
  studentName?: string;
}

function createParticipantId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  throw new Error("Este navegador não oferece suporte a identificadores seguros.");
}

export function useActivityParticipant(authenticatedName?: string) {
  const [participantId, setParticipantId] = useState("");
  const [studentName, setStudentName] = useState("");

  useEffect(() => {
    if (authenticatedName) return;
    let active = true;

    queueMicrotask(() => {
      if (!active) return;
      try {
        const storedValue = window.localStorage.getItem(STORAGE_KEY);
        const stored = storedValue ? JSON.parse(storedValue) as StoredParticipant : null;
        if (stored?.participantId && stored.studentName) {
          setParticipantId(stored.participantId);
          setStudentName(stored.studentName);
          return;
        }
        const nextParticipantId = createParticipantId();
        setParticipantId(nextParticipantId);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
          participantId: nextParticipantId,
          studentName: "",
        } satisfies StoredParticipant));
      } catch {
        setParticipantId("");
      }
    });

    return () => {
      active = false;
    };
  }, [authenticatedName]);

  const updateStudentName = useCallback((value: string) => {
    const normalizedName = value.replace(/\s+/g, " ").slice(0, 120);
    setStudentName(normalizedName);
    if (!participantId) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        participantId,
        studentName: normalizedName,
      } satisfies StoredParticipant));
    } catch {
      // Ranking submission will display a validation error if persistence is unavailable.
    }
  }, [participantId]);

  const payload = useCallback((): ActivityParticipantPayload => {
    if (authenticatedName) return {};
    return { participantId, studentName: studentName.trim() };
  }, [authenticatedName, participantId, studentName]);

  return useMemo(
    () => ({
      participantId,
      studentName: authenticatedName ?? studentName,
      setStudentName: updateStudentName,
      isNameValid: Boolean(authenticatedName) || studentName.trim().length >= 2,
      payload,
    }),
    [authenticatedName, participantId, studentName, updateStudentName, payload],
  );
}
