"use client";

import { useEffect } from "react";

import { authClient } from "@/lib/auth-client";

/** Páginas não podem gravar cookies; esta consulta é que renova a sessão com o uso. */
export function KeepSession() {
  useEffect(() => {
    void authClient.getSession().catch(() => undefined);
  }, []);
  return null;
}
