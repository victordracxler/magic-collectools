"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { textLinkClass } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { checkEmail } from "@/lib/account-errors";
import { authClient } from "@/lib/auth-client";

import { ResendVerification } from "./resend-verification";
import { AccountPage, Field, FormError, SubmitButton } from "./ui";
import { useAccountForm } from "./use-account-form";

export type SignInNotice = "verified" | "badLink" | "passwordChanged";

export function SignInForm({ notice }: { notice?: SignInNotice }) {
  const t = useTranslations("Account");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const form = useAccountForm({
    checks: { email: checkEmail, password: (value) => (value ? undefined : "passwordRequired") },
    send: (values) => {
      setEmail(values.email);
      return authClient.signIn.email(values);
    },
    onSuccess: () => {
      router.push("/colecao");
      router.refresh();
    },
  });

  return (
    <AccountPage title={t("signIn.title")}>
      {notice && <Message role="status">{t(`signIn.${notice}`)}</Message>}
      <form method="post" noValidate onSubmit={form.onSubmit} className="space-y-5">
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
          autoComplete="current-password"
          error={form.fieldErrors.password}
        />
        <FormError error={form.formError} />
        <SubmitButton pending={form.pending}>{t("signIn.submit")}</SubmitButton>
      </form>
      {form.formError === "emailNotVerified" && <ResendVerification email={email} />}
      <div>
        <p>
          <Link href="/esqueci-senha" className={textLinkClass}>
            {t("signIn.forgot")}
          </Link>
        </p>
        <p className="flex flex-wrap items-center gap-x-2">
          {t("signIn.noAccount")}{" "}
          <Link href="/criar-conta" className={textLinkClass}>
            {t("signIn.signUp")}
          </Link>
        </p>
      </div>
    </AccountPage>
  );
}
