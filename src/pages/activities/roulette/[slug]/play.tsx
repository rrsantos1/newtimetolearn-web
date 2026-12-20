import { useEffect, useState } from "react";
import { useTranslation } from "@/hooks/useTranslation";
import { useRouter } from "next/router";
import Link from "next/link";
import axios from "axios";
import { ArrowLeft, RotateCw, Sparkles } from "lucide-react";
import { PublicActivityLayout } from "@/modules/activities/components/PublicActivityLayout";
import { ActivitySoundToggle } from "@/modules/activities/components/ActivitySoundToggle";
import {
  prepareActivitySpinSound,
  startActivitySpinSound,
  stopActivitySpinSound,
} from "@/modules/users/utils/activitySounds";
import { useAuth } from "@/modules/auth/contexts/AuthContext";
import api from "@/lib/api";

interface RouletteResponse {
  success: true;
  data: {
    slug: string;
    type: string;
    version: {
      name: string;
      description: string | null;
      content: { topics: string[] };
    };
  };
}
const COLORS = [
  "#1D4ED8", "#6D28D9", "#0F766E", "#BE185D",
  "#9A3412", "#4338CA", "#0369A1", "#6B21A8",
  "#047857", "#9F1239", "#1E40AF", "#7C2D12",
  "#115E59", "#5B21B6", "#334155", "#854D0E",
];
function getMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { error?: { message?: string } }
      | undefined;
    return data?.error?.message ?? fallback;
  }
  return fallback;
}
export default function RoulettePlayPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const slug = typeof router.query.slug === "string" ? router.query.slug : "";
  const backHref = !user
    ? "/"
    : user.roles.includes("TEACHER")
      ? "/teacher"
      : user.roles.includes("ADMIN")
        ? "/admin"
        : "/student/activities";
  const [activity, setActivity] = useState<RouletteResponse["data"] | null>(
    null,
  );
  const [remaining, setRemaining] = useState<string[]>([]);
  const [rotation, setRotation] = useState(0);
  const [selected, setSelected] = useState("");
  const [spinning, setSpinning] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!router.isReady || !slug) return;
    let active = true;
    void (async () => {
      try {
        const response = user
          ? await api.get<RouletteResponse>(`/activities/${encodeURIComponent(slug)}`)
          : await api.get<RouletteResponse>(`/activities/public/${encodeURIComponent(slug)}`);
        if (!active) return;
        if (response.data.data.type !== "roulette")
          throw new Error(t("activities.play.roulette.typeError"));
        setActivity(response.data.data);
        setRemaining(response.data.data.version.content.topics);
      } catch (cause: unknown) {
        if (active)
          setError(getMessage(cause, t("activities.play.roulette.loadError")));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [router.isReady, slug, t, user]);
  useEffect(() => {
    prepareActivitySpinSound();
    return () => stopActivitySpinSound();
  }, []);
  const wheelTopics = remaining;
  function spin(): void {
    if (spinning || remaining.length === 0 || wheelTopics.length === 0) return;
    const availableTopics = selected
      ? remaining.filter((topic) => topic !== selected)
      : remaining;
    if (availableTopics.length === 0) {
      setRemaining([]);
      return;
    }
    const topic =
      availableTopics[Math.floor(Math.random() * availableTopics.length)];
    const index = availableTopics.indexOf(topic ?? "");
    if (index < 0) return;
    const sector = 360 / availableTopics.length;
    const sectorCenter = (index + 0.5) * sector;
    const pointerAngle = 270;
    const alignment =
      (pointerAngle - ((rotation % 360) + sectorCenter) % 360 + 360) % 360;
    setRemaining(availableTopics);
    setSelected(topic ?? "");
    startActivitySpinSound();
    setRotation(rotation + 360 * 6 + alignment);
    setSpinning(true);
  }
  function finishSpin(): void {
    if (!spinning) return;
    stopActivitySpinSound();
    setRotation((current) => current % 360);
    setSpinning(false);
  }
  const longestTopicLength = Math.max(0, ...wheelTopics.map((topic) => topic.length));
  const labelFontClass =
    longestTopicLength > 80
      ? "text-[9px] sm:text-[10px]"
      : wheelTopics.length > 24
        ? "text-[9px] sm:text-[10px]"
        : wheelTopics.length > 18
          ? "text-[10px] sm:text-xs"
          : wheelTopics.length > 12
            ? "text-xs sm:text-sm"
            : wheelTopics.length > 8
              ? "text-sm sm:text-base"
              : "text-base sm:text-lg";
  const gradient =
    wheelTopics.length > 0
      ? `conic-gradient(${wheelTopics.map((_, index) => `${COLORS[index % COLORS.length]} ${(index / wheelTopics.length) * 100}% ${((index + 1) / wheelTopics.length) * 100}%`).join(", ")})`
      : "conic-gradient(#e5e7eb 0% 100%)";
  return (
    <PublicActivityLayout
      immersive
      title={activity?.version.name ?? t("activities.type.roulette")}
      description={activity?.version.description ?? t("play.readyDescription")}
      titleActions={
        <>
          <ActivitySoundToggle />
          <Link
            href={backHref}
            className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-muted"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            {t("play.back")}
          </Link>
        </>
      }
    >
      {loading ? (
        <p
          role="status"
          className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted"
        >
          {t("play.loading")}
        </p>
      ) : error ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"
        >
          {error}
        </p>
      ) : activity ? (
        <section className="relative z-0 w-full rounded-2xl border border-border bg-surface p-4 sm:p-8">
          <div className="grid w-full items-start gap-6 lg:grid-cols-[minmax(0,720px)_minmax(260px,320px)] lg:justify-center">
            <div className="flex min-w-0 flex-col items-center">
              <p className="text-sm text-muted">
                {t("activities.play.roulette.remainingTopics")}:{" "}
                <strong className="text-dark">{remaining.length}</strong>
              </p>
              <div className="relative mt-4 aspect-square w-full max-w-180">
                {Array.from({ length: 20 }, (_, index) => {
                  const angle = (360 / 20) * index;
                  const radians = (angle * Math.PI) / 180;
                  const offset = 49 * Math.cos(radians);
                  const verticalOffset = 49 * Math.sin(radians);
                  return (
                    <span
                      key={angle}
                      aria-hidden="true"
                      className={`absolute z-20 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-900 bg-amber-300 shadow-[0_0_0_2px_rgba(255,255,255,0.95),0_0_9px_rgba(245,158,11,0.9)] sm:size-3.5 ${spinning ? "animate-pulse" : "opacity-100"}`}
                      style={{
                        left: `calc(50% + ${offset}%)`,
                        top: `calc(50% + ${verticalOffset}%)`,
                        animationDelay: `${index * 50}ms`,
                      }}
                    />
                  );
                })}
                <div
                  aria-hidden="true"
                  className="absolute -left-5 top-1/2 z-30 -translate-y-1/2 border-y-16 border-l-28 border-y-transparent border-l-amber-400 drop-shadow-[0_2px_4px_rgba(15,23,42,0.55)]"
                />
                <div
                  onTransitionEnd={(event) => {
                    if (event.target === event.currentTarget) finishSpin();
                  }}
                  role="img"
                  aria-label={t("activities.play.roulette.wheelLabel")}
                  className="pointer-events-none absolute inset-0 rounded-full border-[10px] border-slate-900 shadow-[0_10px_32px_rgba(15,23,42,0.3)] sm:border-[12px]"
                  style={{
                    background: gradient,
                    transform: `rotate(${rotation}deg)`,
                    transition: spinning
                      ? "transform 4.02s cubic-bezier(0.12, 0.78, 0.12, 1)"
                      : "none",
                  }}
                >
                  {wheelTopics.map((topic, index) => {
                    const angle = (index + 0.5) * (360 / wheelTopics.length);
                    const labelWidth = Math.max(
                      18,
                      Math.min(42, 110 * Math.sin(Math.PI / wheelTopics.length)),
                    );
                    const normalizedAngle = angle % 360;
                    const labelRotation =
                      normalizedAngle > 90 && normalizedAngle < 270 ? -90 : 90;
                    return (
                      <span
                        key={topic}
                        aria-hidden="true"
                        className="absolute inset-0"
                        style={{ transform: `rotate(${angle}deg)` }}
                      >
                        <span
                          className={`absolute left-1/2 top-[18%] flex -translate-x-1/2 -translate-y-1/2 items-center justify-center text-center ${labelFontClass} font-bold leading-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]`}
                          style={{
                            width: `${labelWidth}%`,
                            transform: `rotate(${labelRotation}deg)`,
                            overflowWrap: "anywhere",
                          }}
                        >
                          {topic}
                        </span>
                      </span>
                    );
                  })}
                  <div className="absolute inset-[44%] flex items-center justify-center rounded-full border-4 border-amber-300 bg-linear-to-br from-slate-900 to-indigo-950 text-lg text-amber-200 shadow-[0_4px_14px_rgba(15,23,42,0.45)] sm:text-xl">
                    🎡
                  </div>
                </div>
              </div>
              {remaining.length > 0 ? (
                <button
                  type="button"
                  onClick={spin}
                  disabled={spinning}
                  className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-indigo-700 px-8 py-3 text-base font-bold text-white shadow-md shadow-indigo-900/20 transition hover:bg-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RotateCw size={19} aria-hidden="true" />
                  {spinning
                    ? t("play.spinning")
                    : selected
                      ? t("play.spinNext")
                      : t("play.spin")}
                </button>
              ) : (
                <div className="mt-6 rounded-xl bg-green-50 p-4 text-sm font-semibold text-green-800">
                  {t("activities.play.roulette.allDrawn")}
                </div>
              )}
              {remaining.length === 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setRemaining(activity.version.content.topics);
                    setSelected("");
                    setRotation(0);
                  }}
                  className="mt-3 min-h-10 rounded-xl border border-border px-5 text-sm font-semibold text-dark"
                >
                  {t("activities.play.roulette.resetWheel")}
                </button>
              )}
            </div>
            {selected && !spinning && (
              <div
                aria-live="polite"
                className="w-full rounded-2xl border border-indigo-200 bg-linear-to-br from-indigo-50 to-sky-50 p-5 text-left shadow-sm lg:mt-12"
              >
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                  {t("activities.play.roulette.selectedTopic")}
                </p>
                <h2 className="mt-2 text-2xl font-bold text-slate-900">
                  {selected}
                </h2>
              </div>
            )}
          </div>
        </section>
      ) : null}
    </PublicActivityLayout>
  );
}