"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps, ReactNode } from "react";

import { RequiresConnection } from "@/components/offline/connection-status";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Message } from "@/components/ui/message";
import { PageTitle } from "@/components/ui/page-title";
import { Sheet } from "@/components/ui/sheet";
import type { AccountError } from "@/lib/account-errors";
import { PASSWORD_MAX, PASSWORD_MIN, USERNAME_MAX, USERNAME_MIN } from "@/lib/account-rules";

const limits: Partial<Record<AccountError, { min: number; max: number }>> = {
  usernameLength: { min: USERNAME_MIN, max: USERNAME_MAX },
  passwordShort: { min: PASSWORD_MIN, max: PASSWORD_MAX },
  passwordLong: { min: PASSWORD_MIN, max: PASSWORD_MAX },
};

export function useErrorText() {
  const t = useTranslations("Errors");
  return (error: AccountError) => t(error, limits[error] ?? { min: 0, max: 0 });
}

export function AccountPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-md space-y-6">
      <PageTitle>{title}</PageTitle>
      <Sheet className="space-y-5 sm:p-6">{children}</Sheet>
    </div>
  );
}

type FieldProps = Omit<ComponentProps<typeof TextField>, "error"> & { error?: AccountError };

export function Field({ error, ...field }: FieldProps) {
  const errorText = useErrorText();
  return <TextField {...field} error={error && errorText(error)} />;
}

export function SubmitButton({ pending, children }: { pending: boolean; children: ReactNode }) {
  const t = useTranslations("Account");
  return (
    <RequiresConnection>
      <Button type="submit" variant="primary" disabled={pending} className="w-full">
        {pending ? t("submitting") : children}
      </Button>
    </RequiresConnection>
  );
}

export function FormError({ error }: { error?: AccountError }) {
  const errorText = useErrorText();
  return <Message role="alert">{error && errorText(error)}</Message>;
}
