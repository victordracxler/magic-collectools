"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { textLinkClass } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { checkEmail, checkNewPassword, checkUsername } from "@/lib/account-errors";
import { PASSWORD_MIN, USERNAME_MAX, USERNAME_MIN } from "@/lib/account-rules";
import { authClient } from "@/lib/auth-client";

import { ResendVerification } from "./resend-verification";
import { AccountPage, Field, FormError, SubmitButton } from "./ui";
import { useAccountForm } from "./use-account-form";

export function SignUpForm() {
  const t = useTranslations("Account");
  const [sentTo, setSentTo] = useState<string>();
  const form = useAccountForm({
    checks: { username: checkUsername, email: checkEmail, password: checkNewPassword },
    send: ({ username, email, password }) =>
      authClient.signUp.email({
        username,
        name: username,
        email,
        password,
        callbackURL: "/entrar?confirmado=1",
      }),
    onSuccess: ({ email }) => setSentTo(email),
  });

  if (sentTo) {
    return (
      <AccountPage title={t("signUp.doneTitle")}>
        <Message role="status">{t("signUp.done", { email: sentTo })}</Message>
        <ResendVerification email={sentTo} />
      </AccountPage>
    );
  }

  return (
    <AccountPage title={t("signUp.title")}>
      <form method="post" noValidate onSubmit={form.onSubmit} className="space-y-5">
        <Field
          name="username"
          label={t("fields.username")}
          hint={t("fields.usernameHint", { min: USERNAME_MIN, max: USERNAME_MAX })}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          error={form.fieldErrors.username}
        />
        <Field
          name="email"
          type="email"
          label={t("fields.email")}
          autoComplete="email"
          error={form.fieldErrors.email}
        />
        <Field
          name="password"
          type="password"
          label={t("fields.password")}
          hint={t("fields.passwordHint", { min: PASSWORD_MIN })}
          autoComplete="new-password"
          error={form.fieldErrors.password}
        />
        <FormError error={form.formError} />
        <SubmitButton pending={form.pending}>{t("signUp.submit")}</SubmitButton>
      </form>
      <p className="flex flex-wrap items-center gap-x-2">
        {t("signUp.haveAccount")}{" "}
        <Link href="/entrar" className={textLinkClass}>
          {t("signUp.signIn")}
        </Link>
      </p>
    </AccountPage>
  );
}
