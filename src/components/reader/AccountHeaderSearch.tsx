"use client";

import { useState } from "react";
import { IconSearch } from "@/components/ui/Icons";

/** Toggles a small search field that submits to the proceedings search. */
export function AccountHeaderSearch({ locale, placeholder, submitLabel }: { locale: string; placeholder: string; submitLabel: string }) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} aria-label={submitLabel} className="p-1.5 text-white/80 transition hover:text-white">
        <IconSearch className="size-4" />
      </button>
    );
  }

  return (
    <form action={`/${locale}/proceedings`} role="search" className="flex items-center gap-1">
      <label htmlFor="account-search" className="sr-only">
        {placeholder}
      </label>
      <input
        id="account-search"
        name="q"
        type="search"
        autoFocus
        placeholder={placeholder}
        className="w-36 border border-white/25 bg-transparent px-2 py-1 text-[13px] text-white outline-none placeholder:text-white/50 focus:border-white sm:w-44"
      />
      <button type="submit" aria-label={submitLabel} className="p-1.5 text-white/80 transition hover:text-white">
        <IconSearch className="size-4" />
      </button>
    </form>
  );
}
