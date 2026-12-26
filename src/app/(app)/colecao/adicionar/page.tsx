import { redirect } from "next/navigation";

import { requireUser } from "@/server/session";

/** O cadastro pelo nome passou para Buscar; o endereço antigo continua valendo. */
export default async function AddCardPage() {
  await requireUser();
  redirect("/buscar");
}
