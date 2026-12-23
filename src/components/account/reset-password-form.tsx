"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { textLinkClass } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { checkNewPassword } from "@/lib/account-errors";
import { PASSWORD_MIN } from "@/lib/account-rules";
import { authClient } from "@/lib/auth-client";

import { AccountPage, Field, FormError, SubmitButton } from "./ui";
import { useAccountForm } from "./use-account-form";

export function ResetPasswordForm({ token }: { token?: string }) {
  const t = useTranslations("Account");
  const router = useRouter();
  const form = useAccountForm({
    checks: { password: checkNewPassword },
    send: ({ password }) => authClient.resetPassword({ newPassword: password, token }),
    onSuccess: () => router.replace("/entrar?senha=1"),
  });
  const badLink = !token || form.formError === "badLink";

  return (
    <AccountPage title={t("reset.title")}>
      {badLink ? (
        <>
          <Message role="status">{t("reset.badLink")}</Message>
          <p>
            <Link href="/esqueci-senha" className={textLinkClass}>
              {t("reset.requestAnother")}
            </Link>
          </p>
        </>
      ) : (
        <form method="post" noValidate onSubmit={form.onSubmit} className="space-y-5">
          <Field
            name="password"
            type="password"
            label={t("fields.newPassword")}
            hint={t("fields.passwordHint", { min: PASSWORD_MIN })}
            autoComplete="new-password"
            error={form.fieldErrors.password}
          />
          <FormError error={form.formError} />
          <SubmitButton pending={form.pending}>{t("reset.submit")}</SubmitButton>
        </form>
      )}
    </AccountPage>
  );
}
