import { FillInBlanksEditor } from "@/modules/activities/components/FillInBlanksEditor";
import { useRouter } from "next/router";

export default function EditFillInBlanksPage() {
  const router = useRouter();
  const slug = typeof router.query.slug === "string" ? router.query.slug : undefined;
  return <FillInBlanksEditor slug={slug} />;
}
