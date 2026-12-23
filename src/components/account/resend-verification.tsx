"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { RequiresConnection } from "@/components/offline/connection-status";
import { textLinkClass } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { toAccountError, type AccountError } from "@/lib/account-errors";
import { authClient } from "@/lib/auth-client";

import { FormError } from "./ui";

export function ResendVerification({ email }: { email: string }) {
  const t = useTranslations("Account.resend");
  const [state, setState] = useState<"idle" | "pending" | "done">("idle");
  const [error, setError] = useState<AccountError>();

  async function resend() {
    setState("pending");
    setError(undefined);
    const result = await authClient
      .sendVerificationEmail({ email, callbackURL: "/entrar?confirmado=1" })
      .catch(() => ({ error: {} }));
    if (result.error) setError(toAccountError(result.error));
    setState(result.error ? "idle" : "done");
  }

  if (state === "done") return <Message role="status">{t("done")}</Message>;

  return (
    <div className="space-y-2">
      <RequiresConnection>
        <button
          type="button"
          onClick={resend}
          disabled={state === "pending"}
          className={textLinkClass}
        >
          {t("action")}
        </button>
      </RequiresConnection>
      <FormError error={error} />
    </div>
  );
}
