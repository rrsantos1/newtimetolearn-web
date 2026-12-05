import { useState } from "react";
import axios from "axios";
import { useFormik } from "formik";
import * as Yup from "yup";
import { UserPlus } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";
import { createStudentAccount } from "../services/teacherStudentService";

interface StudentAccountFormProps {
  onCreated: (message: string) => void | Promise<void>;
}

interface StudentAccountFormValues {
  name: string;
  username: string;
  password: string;
  email: string;
}

export function StudentAccountForm({ onCreated }: StudentAccountFormProps) {
  const { t } = useTranslation();
  const [notice, setNotice] = useState("");
  const [success, setSuccess] = useState("");

  const formik = useFormik<StudentAccountFormValues>({
    initialValues: { name: "", username: "", password: "", email: "" },
    validationSchema: Yup.object({
      name: Yup.string().trim().min(2).max(120).required(t("teacherStudents.studentName")),
      username: Yup.string().when("email", {
        is: (email: string) => !email?.trim(),
        then: (schema) => schema.trim().min(3).max(30).matches(/^[a-zA-Z0-9._-]+$/).required(t("teacherStudents.username")),
        otherwise: (schema) => schema.trim().min(3).max(30).matches(/^[a-zA-Z0-9._-]+$/).notRequired(),
      }),
      password: Yup.string().when("email", {
        is: (email: string) => !email?.trim(),
        then: (schema) => schema.min(8).max(72).required(t("teacherStudents.studentPassword")),
        otherwise: (schema) => schema.min(8).max(72).notRequired(),
      }),
      email: Yup.string().trim().email().max(255),
    }),
    onSubmit: async (values, helpers) => {
      setNotice("");
      setSuccess("");
      try {
        const result = await createStudentAccount({
          name: values.name.trim(),
          ...(values.username.trim() ? { username: values.username.trim().toLowerCase() } : {}),
          ...(values.password ? { password: values.password } : {}),
          ...(values.email.trim() ? { email: values.email.trim().toLowerCase() } : {}),
        });
        setSuccess(result.message);
        helpers.resetForm();
        await onCreated(result.message);
      } catch (error: unknown) {
        if (axios.isAxiosError<{ error?: { message?: string } }>(error)) {
          setNotice(error.response?.data.error?.message ?? t("teacherStudents.operationError"));
        } else {
          setNotice(t("teacherStudents.operationError"));
        }
      } finally {
        helpers.setSubmitting(false);
      }
    },
  });

  const inputClass = "mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3 text-sm text-dark outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-100";

  return (
    <section aria-labelledby="create-student-account-title">
      <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <UserPlus size={21} aria-hidden="true" />
      </span>
      <h2 id="create-student-account-title" className="mt-4 font-semibold text-dark">
        {t("teacherStudents.createAccount")}
      </h2>
      <p className="mt-2 text-sm leading-6 text-muted">
        {t("teacherStudents.createAccountDescription")}
      </p>

      {notice && <p className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">{notice}</p>}
      {success && <p className="mt-3 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800" role="status">{success}</p>}

      <form className="mt-4 space-y-3" noValidate onSubmit={formik.handleSubmit}>
        <div>
          <label htmlFor="new-student-name" className="block text-sm font-medium text-dark">
            {t("teacherStudents.studentName")}
          </label>
          <input
            id="new-student-name"
            name="name"
            type="text"
            autoComplete="off"
            value={formik.values.name}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            aria-invalid={Boolean(formik.touched.name && formik.errors.name)}
            className={inputClass}
          />
          {formik.touched.name && formik.errors.name && <p className="mt-1 text-xs text-red-600">{formik.errors.name}</p>}
        </div>
        <div>
          <label htmlFor="new-student-username" className="block text-sm font-medium text-dark">
            {t("teacherStudents.username")}
          </label>
          <input
            id="new-student-username"
            name="username"
            type="text"
            autoComplete="off"
            placeholder={t("teacherStudents.usernamePlaceholder")}
            value={formik.values.username}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            aria-invalid={Boolean(formik.touched.username && formik.errors.username)}
            className={inputClass}
          />
          {formik.touched.username && formik.errors.username && <p className="mt-1 text-xs text-red-600">{formik.errors.username}</p>}
        </div>
        <div>
          <label htmlFor="new-student-email" className="block text-sm font-medium text-dark">
            {t("teacherStudents.existingStudentEmail")}
          </label>
          <input
            id="new-student-email"
            name="email"
            type="email"
            autoComplete="email"
            value={formik.values.email}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            aria-invalid={Boolean(formik.touched.email && formik.errors.email)}
            className={inputClass}
          />
          {formik.touched.email && formik.errors.email && <p className="mt-1 text-xs text-red-600">{formik.errors.email}</p>}
          <p className="mt-1 text-xs text-muted">{t("teacherStudents.existingStudentEmailHint")}</p>
        </div>
        <div>
          <label htmlFor="new-student-password" className="block text-sm font-medium text-dark">
            {t("teacherStudents.studentPassword")}
          </label>
          <input
            id="new-student-password"
            name="password"
            type="password"
            autoComplete="new-password"
            value={formik.values.password}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            aria-invalid={Boolean(formik.touched.password && formik.errors.password)}
            className={inputClass}
          />
          {formik.touched.password && formik.errors.password && <p className="mt-1 text-xs text-red-600">{formik.errors.password}</p>}
          <p className="mt-1 text-xs text-muted">{t("teacherStudents.studentPasswordHint")}</p>
        </div>
        <button
          type="submit"
          disabled={formik.isSubmitting}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
          style={{ color: "var(--primary-foreground)" }}
        >
          <UserPlus size={16} aria-hidden="true" />
          {formik.isSubmitting ? t("teacherStudents.creatingAccount") : t("teacherStudents.createAccountButton")}
        </button>
      </form>
    </section>
  );
}
