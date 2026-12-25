"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { RequiresConnection } from "@/components/offline/connection-status";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { authClient } from "@/lib/auth-client";
import { clearDevice } from "@/lib/offline/store";
import { hasPendingTheme, syncTheme } from "@/lib/offline/theme-choice";

export function SignOutButton() {
  const t = useTranslations("Header");
  const router = useRouter();
  const [state, setState] = useState<"idle" | "pending" | "failed">("idle");
  const pending = state === "pending";

  async function signOut() {
    if (pending) return;
    setState("pending");
    // Depois de sair, a conta não recebe mais a escolha, e o aparelho a apaga.
    if (hasPendingTheme()) await syncTheme();
    const { error } = await authClient.signOut().catch(() => ({ error: {} }));
    if (error) return setState("failed");
    // Se falhar, a cópia ainda é apagada quando outra conta entrar neste aparelho.
    await clearDevice().catch(() => undefined);
    router.push("/entrar");
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <Message role="alert">{state === "failed" && t("signOutFailed")}</Message>
      <RequiresConnection>
        {/* Não usa `disabled`, que tiraria o foco daqui: o menu da conta fecharia antes da resposta. */}
        <Button onClick={signOut} aria-disabled={pending} className="w-full">
          {pending ? t("signingOut") : t("signOut")}
        </Button>
      </RequiresConnection>
    </div>
  );
}
