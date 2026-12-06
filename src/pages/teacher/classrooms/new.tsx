import { useState } from "react";
import { useRouter } from "next/router";
import { useFormik } from "formik";
import * as Yup from "yup";
import { RoleBasedLayout } from "@/components/layout/RoleBasedLayout";
import { useTranslation } from "@/hooks/useTranslation";
import { createClassroom } from "@/modules/classrooms/services/classroomService";

interface FormValues { name: string; description: string; }
export default function NewClassroomPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const [error, setError] = useState("");
  const formik = useFormik<FormValues>({
    initialValues: { name: "", description: "" },
    validationSchema: Yup.object({
      name: Yup.string().trim().min(2).max(120).required(t("classrooms.name")),
      description: Yup.string().max(1000),
    }),
    onSubmit: async (values, helpers) => {
      setError("");
      try {
        const classroom = await createClassroom({ name: values.name.trim(), description: values.description.trim() || null });
        await router.replace(`/teacher/classrooms/${classroom.id}`);
      } catch {
        setError(t("classrooms.operationError"));
      } finally {
        helpers.setSubmitting(false);
      }
    },
  });
  const inputClass = "mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3 text-sm text-dark outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-100";
  return (
    <RoleBasedLayout area="teacher" allowedRoles={["TEACHER"]} title={t("classrooms.create")} description={""}>
      <form noValidate onSubmit={formik.handleSubmit} className="max-w-2xl space-y-5 rounded-2xl border border-border bg-surface p-5 sm:p-7">
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <div>
          <label htmlFor="classroom-name" className="block text-sm font-semibold text-dark">{t("classrooms.name")}</label>
          <input id="classroom-name" name="name" value={formik.values.name} onChange={formik.handleChange} onBlur={formik.handleBlur} aria-invalid={Boolean(formik.touched.name && formik.errors.name)} className={inputClass} />
          {formik.touched.name && formik.errors.name && <p className="mt-1 text-sm text-red-600">{formik.errors.name}</p>}
        </div>
        <div>
          <label htmlFor="classroom-description" className="block text-sm font-semibold text-dark">{t("classrooms.descriptionLabel")}</label>
          <textarea id="classroom-description" name="description" rows={3} value={formik.values.description} onChange={formik.handleChange} onBlur={formik.handleBlur} className={inputClass} />
          {formik.touched.description && formik.errors.description && <p className="mt-1 text-sm text-red-600">{formik.errors.description}</p>}
        </div>
        <button type="submit" disabled={formik.isSubmitting} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-white disabled:opacity-60" style={{ color: "var(--primary-foreground)" }}>{t("classrooms.save")}</button>
      </form>
    </RoleBasedLayout>
  );
}
