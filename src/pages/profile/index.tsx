import { useEffect, useState } from "react";
import axios from "axios";
import { CheckCircle2, KeyRound, Mail, UserRound } from "lucide-react";
import { AuthenticatedLayout } from "@/components/layout/AuthenticatedLayout";
import { LoadingState } from "@/components/ui/LoadingState";
import { useAuth } from "@/modules/auth/contexts/AuthContext";
import type {
  ApiErrorResponse,
  UserProfile,
} from "@/modules/auth/types/auth.types";
import { UserProfileDetails } from "@/modules/users/components/UserProfileDetails";
import { UserProfileForm } from "@/modules/users/components/UserProfileForm";
import type { UpdateUserProfileFormValues } from "@/modules/users/schemas/updateUserProfileSchema";
import { userProfileService } from "@/modules/users/services/userProfileService";
import { EmailChangeRequestForm } from "@/modules/auth/components/EmailChangeRequestForm";
import { ChangePasswordForm } from "@/modules/auth/components/ChangePasswordForm";
import { useTranslation } from "@/hooks/useTranslation";
import { translateApiError } from "@/lib/i18n/apiError";

export default function ProfilePage() {
  const { refreshProfile } = useAuth();
  const { t, locale } = useTranslation();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [emailChangeMessage, setEmailChangeMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    userProfileService
      .getProfile()
      .then((data) => {
        if (cancelled) return;

        setProfile(data);
        setErrorMessage("");
      })
      .catch(() => {
        if (cancelled) return;

        setErrorMessage(
          t("profile.loadFailed")
        );
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey, t]);

  const handleSave = async (values: UpdateUserProfileFormValues) => {
    setIsSaving(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const updatedProfile = await userProfileService.updateProfile(values);

      setProfile(updatedProfile);
      await refreshProfile();

      setSuccessMessage(t("profile.updated"));
    } catch (error: unknown) {
      if (axios.isAxiosError<ApiErrorResponse>(error)) {
        const response = error.response?.data;

        if (response?.success === false) {
          setErrorMessage(translateApiError(error, locale, "profile.updateFailed"));
        } else {
          setErrorMessage(
            error.response
              ? t("profile.updateFailed")
              : t("profile.connectionFailed"),
          );
        }
      } else {
        setErrorMessage(t("profile.unexpected"));
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AuthenticatedLayout title={t("profile.title")}>
      {isLoading ? (
        <LoadingState label={t("profile.loading")} />
      ) : (
        <div className="space-y-6">
          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-800"
            >
              {errorMessage}
              <button
                type="button"
                onClick={() => {
                  setIsLoading(true);
                  setReloadKey((current) => current + 1);
                }}
                className="ml-2 font-semibold underline underline-offset-2"
              >
                Tentar novamente
              </button>
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm leading-6 text-green-800"
            >
              <CheckCircle2
                size={19}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />
              {successMessage}
            </div>
          )}

          {profile && (
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
                <div className="mb-6 flex items-center gap-3">
                  <span className="flex size-11 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <UserRound size={23} aria-hidden="true" />
                  </span>

                  <div>
                    <h2 className="text-lg font-bold text-dark">
                      {t("profile.personal")}
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                      {t("profile.personalDescription")}
                    </p>
                  </div>
                </div>

                <UserProfileForm
                  key={profile.id}
                  initialName={profile.name}
                  isSaving={isSaving}
                  onSave={handleSave}
                />
              </section>

              <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
                <h2 className="mb-5 text-lg font-bold text-dark">
                  {t("profile.accountInfo")}
                </h2>

                <UserProfileDetails profile={profile} />
              </section>
              
              <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
                <div className="mb-6 flex items-center gap-3">
                    <span className="flex size-11 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <Mail size={23} aria-hidden="true" />
                    </span>

                    <div>
                    <h2 className="text-lg font-bold text-dark">
                        {t("profile.changeEmail")}
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                        {t("profile.currentEmail")} {profile.email || t("profile.noEmailRegistered")}
                    </p>
                    </div>
                </div>

                {emailChangeMessage && (
                    <div
                    role="status"
                    className="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm leading-6 text-green-800"
                    >
                    {emailChangeMessage}
                    </div>
                )}

                <p className="mb-5 text-sm leading-6 text-muted">
                    {t("profile.emailInstructions")}
                </p>

                <EmailChangeRequestForm
                    currentEmail={profile.email}
                    onSuccess={setEmailChangeMessage}
                />
              </section>

              <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
                <div className="mb-6 flex items-center gap-3">
                    <span className="flex size-11 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <KeyRound size={23} aria-hidden="true" />
                    </span>

                    <div>
                    <h2 className="text-lg font-bold text-dark">
                        {t("profile.changePassword")}
                    </h2>

                    <p className="mt-1 text-sm text-muted">
                        {t("profile.passwordDescription")}
                    </p>
                    </div>
                </div>

                <ChangePasswordForm />
              </section>
            </div>
          )}
        </div>
      )}
    </AuthenticatedLayout>
  );
}