import { useState } from "react";
import Link from "next/link";
import axios from "axios";
import { ArrowLeft, CheckCircle2, ClipboardList } from "lucide-react";
import { RoleBasedLayout } from "@/components/layout/RoleBasedLayout";
import { SentenceOrderForm } from "@/modules/activities/components/SentenceOrderForm";
import type { CreateSentenceOrderFormValues } from "@/modules/activities/schemas/createDragDropSchemas";
import { createDragDropActivityService } from "@/modules/activities/services/createDragDropActivityService";
import { activityCoverService } from "@/modules/activities/services/activityCoverService";

export default function NewSentenceOrderPage() {
  const [success, setSuccess] = useState(false);
  const [submitError, setSubmitError] = useState("");
  async function handleSubmit(values: CreateSentenceOrderFormValues): Promise<void> {
    setSubmitError("");
    try {
      const result = await createDragDropActivityService.createSentenceOrder(values);
      if (values.coverMediaAssetId) await activityCoverService.update(result.activity.slug, values.coverMediaAssetId);
      setSuccess(true);
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        const data = error.response?.data as { error?: { message?: string } } | undefined;
        setSubmitError(data?.error?.message ?? "Não foi possível criar a atividade.");
      } else setSubmitError("Ocorreu um erro inesperado.");
    }
  }
  return <RoleBasedLayout area="teacher" allowedRoles={["TEACHER"]} title="Criar Sentence Order" description="Crie frases para os alunos organizarem as palavras.">
    {success ? <section className="mx-auto max-w-2xl rounded-2xl border border-border bg-surface p-8 text-center">
      <CheckCircle2 className="mx-auto mb-4 size-14 text-green-600" /><h2 className="text-2xl font-semibold text-dark">Atividade criada!</h2>
      <p className="mt-3 text-sm text-muted">O rascunho foi salvo e poderá ser enviado para revisão.</p>
      <Link href="/teacher/activities" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-dark px-5 text-sm font-semibold text-white" style={{ color: "var(--primary-foreground)" }}><ClipboardList size={18} /> Minhas atividades</Link>
    </section> : <>
      <div className="mb-6"><Link href="/teacher/activities/new" className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-muted"><ArrowLeft size={16} /> Voltar aos formatos</Link></div>
      <SentenceOrderForm onSubmit={handleSubmit} submitError={submitError} />
    </>}
  </RoleBasedLayout>;
}
