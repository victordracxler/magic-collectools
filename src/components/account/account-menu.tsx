"use client";

import { useTranslations } from "next-intl";

import { HeaderMenu } from "@/components/ui/header-menu";

import { SignOutButton } from "./sign-out-button";
import { ThemePicker } from "./theme-picker";

export type AccountUser = { id: string; username: string };

/** "Conta", no topo do PC. No celular, o mesmo conteúdo fica em "Mais". */
export function AccountMenu({ user }: { user: AccountUser }) {
  const t = useTranslations("Header");

  return (
    <HeaderMenu label={t("account")} className="hidden lg:block">
      <p className="font-semibold break-words">{user.username}</p>
      <ThemePicker userId={user.id} />
      <SignOutButton />
    </HeaderMenu>
  );
}
