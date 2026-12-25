"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { ThemePicker } from "@/components/account/theme-picker";
import { HeaderMenu } from "@/components/ui/header-menu";
import { readOwner } from "@/lib/offline/store";

/** O seletor de tema da consulta sem internet. Sem conta no aparelho, não há de quem guardar. */
export function OfflineThemeMenu() {
  const t = useTranslations("Theme");
  const [owner, setOwner] = useState<string>();

  useEffect(() => {
    readOwner().then(setOwner, () => undefined);
  }, []);

  if (!owner) return null;
  return (
    <HeaderMenu label={t("label")}>
      <ThemePicker userId={owner} labelHidden />
    </HeaderMenu>
  );
}
