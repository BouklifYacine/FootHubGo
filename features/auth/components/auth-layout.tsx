import type { ReactNode } from "react";
import Link from "next/link";
import { BrandMark } from "@/components/app/brand-mark";

/** Centered page frame of the sign-in / sign-up / forgot-password / invite pages. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="bg-muted flex min-h-svh flex-col items-center justify-center gap-6 p-6 md:p-10">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <Link href="/" className="flex items-center gap-2 self-center font-medium">
          <BrandMark size={28} />
          FootHubGo
        </Link>
        {children}
      </div>
    </div>
  );
}

export function TermsNotice({ action }: { action: string }) {
  return (
    <p className="text-muted-foreground text-center text-xs text-balance">
      En cliquant sur « {action} », tu acceptes nos{" "}
      <Link href="/legal/cgu" className="underline underline-offset-4 hover:text-primary">
        Conditions d&apos;utilisation
      </Link>{" "}
      et notre{" "}
      <Link href="/legal/confidentialite" className="underline underline-offset-4 hover:text-primary">
        Politique de confidentialité
      </Link>
      .
    </p>
  );
}

export function OrSeparator() {
  return (
    <div className="after:border-border relative text-center text-sm after:absolute after:inset-0 after:top-1/2 after:z-0 after:flex after:items-center after:border-t">
      <span className="bg-card text-muted-foreground relative z-10 px-2">Ou avec ton email</span>
    </div>
  );
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return <p className="text-destructive text-center text-sm">{message}</p>;
}
