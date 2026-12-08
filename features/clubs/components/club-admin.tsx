"use client";

import { useConfirm } from "@/components/app/confirm-dialog";
import { ErrorState } from "@/components/app/error-state";
import { LoadingState } from "@/components/app/loading-state";
import { formatNumericDate } from "@/lib/format";
import { useEffect, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Crown,
  CreditCard,
  HeartHandshake,
  KeyRound,
  Loader2,
  MoreVertical,
  Pencil,
  Plus,
  Shield,
  Trash2,
  UserMinus,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  clubRoleLabels,
  clubVisibilityLabels,
  sectionCategoryLabels,
  subscriptionPeriodLabels,
  teamLevelLabels,
  teamRoleLabels,
} from "@/lib/enum-labels";
import { queryKeys } from "@/lib/query/keys";
import { useActionMutation } from "@/lib/query/use-action-mutation";
import { openBillingPortal, startClubCheckout } from "@/features/billing/actions";
import { InitialsAvatar } from "@/features/team/components/initials-avatar";
import { InviteCodeDialog } from "@/features/team/components/invite-code-dialog";
import { formatInviteCode } from "@/features/team/invite-code";
import {
  deleteSection,
  removeClubMember,
  setClubRole,
  setSectionMembership,
  transferOwnership,
} from "../actions";
import { useClubAdmin, type ClubAdmin, type ClubAdminMember, type ClubAdminSection } from "../hooks/use-club-admin";
import { useRefreshAll } from "../hooks/use-refresh-all";
import {
  clubRoleChangeError,
  deleteSectionError,
  removeMemberError,
  sectionRoleChangeError,
  transferOwnershipError,
} from "../rules";
import { ClubFormDialog } from "./club-form-dialog";
import { DeleteClubDialog } from "./delete-club-dialog";
import { SectionFormDialog } from "./section-form-dialog";

const invalidate = [queryKeys.club.all, queryKeys.me.team, queryKeys.home, queryKeys.chat.all];

/** Club management (OWNER / ADMIN): club info, sections, members and their roles (+ the optional Stripe demo card). */
export function ClubAdminView() {
  const { data, isPending, error } = useClubAdmin();

  if (isPending) {
    return <LoadingState variant="detail" className="mx-auto max-w-5xl" />;
  }
  if (error) return <ErrorState error={error} />;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 pb-10">
      <ClubInfo data={data} />
      {data.billing && <SupportProject billing={data.billing} />}
      <Sections data={data} />
      <Members data={data} />
      {data.myRole === "OWNER" && <DeleteClubZone />}
    </div>
  );
}

function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-xl border p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/* ---------- club ---------- */

function ClubInfo({ data }: { data: ClubAdmin }) {
  const [editing, setEditing] = useState(false);
  const { club } = data;

  return (
    <Panel
      title="Club"
      action={
        <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
          <Pencil /> Modifier
        </Button>
      }
    >
      <div className="flex items-center gap-4">
        <InitialsAvatar name={club.name} src={club.logoUrl} className="size-14 text-lg" />
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold">{club.name}</h1>
          <p className="text-sm text-muted-foreground">
            {clubVisibilityLabels[club.visibility]} · ton rôle : {clubRoleLabels[data.myRole]}
          </p>
        </div>
      </div>
      {club.description && <p className="text-sm text-muted-foreground">{club.description}</p>}
      <ClubFormDialog
        open={editing}
        onOpenChange={setEditing}
        club={{ name: club.name, description: club.description ?? "", visibility: club.visibility }}
      />
    </Panel>
  );
}

/** OWNER only, at the bottom of the page: deleting the club is never one click away from "Modifier". */
function DeleteClubZone() {
  const [open, setOpen] = useState(false);

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-destructive/30 p-4 md:flex-row md:items-center md:justify-between md:p-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">Supprimer le club</h2>
        <p className="text-sm text-muted-foreground">
          Le club, ses sections et toutes leurs données sont supprimés définitivement.
        </p>
      </div>
      <Button
        variant="outline"
        size="sm"
        className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
        onClick={() => setOpen(true)}
      >
        <Trash2 /> Supprimer le club
      </Button>
      <DeleteClubDialog open={open} onOpenChange={setOpen} />
    </section>
  );
}

/* ---------- optional Stripe demo (billingEnabled(): off by default) ---------- */

const CONFIRMATION_POLL_MS = 2_000;
const CONFIRMATION_TIMEOUT_MS = 20_000;

/**
 * Back from Checkout (`?abonnement=ok`): the webhook activates the subscription a few seconds later.
 * The club data is refetched every 2 s for up to 20 s until it shows the support as active.
 */
function usePaymentConfirmation(active: boolean) {
  const returned = useSearchParams().get("abonnement") === "ok";
  const router = useRouter();
  const queryClient = useQueryClient();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (!returned || active) return;
    const startedAt = Date.now();
    const timer = setInterval(() => {
      if (Date.now() - startedAt >= CONFIRMATION_TIMEOUT_MS) {
        clearInterval(timer);
        setTimedOut(true);
        return;
      }
      void queryClient.invalidateQueries({ queryKey: queryKeys.club.admin });
    }, CONFIRMATION_POLL_MS);
    return () => clearInterval(timer);
  }, [returned, active, queryClient]);

  useEffect(() => {
    if (!returned || !active) return;
    toast.success("Paiement reçu : merci pour ton soutien !");
    router.replace("/app/club", { scroll: false });
  }, [returned, active, router]);

  if (!returned || active) return null;
  return timedOut ? "late" : "waiting";
}

/** "Soutenir le projet": a Stripe demo in test mode. It never unlocks anything: every feature is free. */
function SupportProject({ billing }: { billing: NonNullable<ClubAdmin["billing"]> }) {
  const redirect = { toast: "errors" as const, onSuccess: (result?: { url: string }) => result && window.location.assign(result.url) };
  const checkout = useActionMutation(startClubCheckout, redirect);
  const portal = useActionMutation(openBillingPortal, redirect);
  const confirmation = usePaymentConfirmation(billing.active);
  const pending = checkout.isPending || portal.isPending;

  return (
    <Panel title="Soutenir le projet">
      <p className="text-sm text-muted-foreground">
        FootHubGo est gratuit : toutes les fonctionnalités sont ouvertes à tous les clubs. Ce soutien est une démo de
        paiement Stripe en mode test, aucune vraie carte n&apos;est débitée.
      </p>
      {confirmation === "waiting" && (
        <p role="status" className="flex items-center gap-2 text-sm">
          <Loader2 className="size-4 animate-spin" /> Paiement reçu, activation en cours…
        </p>
      )}
      {confirmation === "late" && (
        <p role="status" className="text-sm text-muted-foreground">
          Paiement reçu : l&apos;activation prend plus de temps que prévu, recharge la page dans un instant.
        </p>
      )}
      {billing.active && (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <HeartHandshake className="size-4 text-muted-foreground" />
          Ton club soutient le projet, merci !
          {billing.subscription && (
            <span className="text-muted-foreground">
              {subscriptionPeriodLabels[billing.subscription.period]} · jusqu&apos;au{" "}
              {formatNumericDate(billing.subscription.endDate)}
            </span>
          )}
        </p>
      )}
      {!billing.canManage ? (
        <p className="text-sm text-muted-foreground">Le soutien est géré par le propriétaire du club.</p>
      ) : billing.active ? (
        <Button variant="outline" size="sm" disabled={pending} onClick={() => portal.mutate()}>
          <CreditCard /> Gérer le soutien
        </Button>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={pending} onClick={() => checkout.mutate({ period: "MONTH" })}>
            Soutenir (mensuel)
          </Button>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => checkout.mutate({ period: "YEAR" })}>
            Soutenir (annuel)
          </Button>
        </div>
      )}
    </Panel>
  );
}

/* ---------- sections ---------- */

function Sections({ data }: { data: ClubAdmin }) {
  const [creating, setCreating] = useState(false);
  return (
    <Panel
      title={`Sections (${data.sections.length})`}
      action={
        <Button size="sm" onClick={() => setCreating(true)}>
          <Plus /> Nouvelle section
        </Button>
      }
    >
      <ul className="grid gap-3 md:grid-cols-2">
        {data.sections.map((section) => (
          <SectionCard key={section.id} section={section} sectionCount={data.sections.length} />
        ))}
      </ul>
      <SectionFormDialog open={creating} onOpenChange={setCreating} />
    </Panel>
  );
}

function SectionCard({ section, sectionCount }: { section: ClubAdminSection; sectionCount: number }) {
  const [dialog, setDialog] = useState<"edit" | "code" | null>(null);
  const remove = useActionMutation(deleteSection, { invalidate });
  const confirm = useConfirm();
  const deleteError = deleteSectionError({ memberCount: section.memberCount }, sectionCount);
  const close = (open: boolean) => !open && setDialog(null);

  return (
    <li className="space-y-2 rounded-lg border p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-medium">{section.name}</p>
          <p className="text-xs text-muted-foreground">
            {sectionCategoryLabels[section.category]} · {teamLevelLabels[section.level]} · {section.memberCount}{" "}
            membre{section.memberCount > 1 ? "s" : ""}
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-8" aria-label={`Actions de la section ${section.name}`}>
              <MoreVertical className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setDialog("edit")}>
              <Pencil className="size-4" /> Modifier
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setDialog("code")}>
              <KeyRound className="size-4" /> Code d&apos;invitation
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              disabled={deleteError !== null || remove.isPending}
              onClick={async () => {
                const ok = await confirm({
                  title: `Supprimer la section ${section.name} ?`,
                  description: "Ses événements, convocations, statistiques et son salon de discussion seront supprimés.",
                  confirmLabel: "Supprimer",
                });
                if (ok) remove.mutate(section.id);
              }}
            >
              <Trash2 className="size-4" /> Supprimer
            </DropdownMenuItem>
            {deleteError && <DropdownMenuLabel className="max-w-56 text-xs font-normal">{deleteError}</DropdownMenuLabel>}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <p className="font-mono text-sm">{section.inviteCode ? formatInviteCode(section.inviteCode) : "Pas de code"}</p>
      <SectionFormDialog
        open={dialog === "edit"}
        onOpenChange={close}
        section={{ id: section.id, name: section.name, category: section.category, level: section.level }}
      />
      <InviteCodeDialog
        open={dialog === "code"}
        onOpenChange={close}
        code={section.inviteCode}
        teamId={section.id}
        sectionName={section.name}
      />
    </li>
  );
}

/* ---------- members ---------- */

function Members({ data }: { data: ClubAdmin }) {
  return (
    <Panel title={`Membres (${data.members.length})`}>
      <ul className="divide-y">
        {data.members.map((member) => (
          <MemberRow key={member.id} member={member} data={data} />
        ))}
      </ul>
    </Panel>
  );
}

function MemberRow({ member, data }: { member: ClubAdminMember; data: ClubAdmin }) {
  const confirm = useConfirm();
  const refreshAll = useRefreshAll();
  const sectionName = new Map(data.sections.map((section) => [section.id, section.name]));
  const me = { userId: data.myUserId, clubRole: data.myRole };
  const target = { userId: member.userId, clubRole: member.role };

  const setRole = useActionMutation(setClubRole, { invalidate });
  const setSection = useActionMutation(setSectionMembership, { invalidate });
  const remove = useActionMutation(removeClubMember, { invalidate });
  // The caller loses the owner role: every permission changes.
  const transfer = useActionMutation(transferOwnership, { onSuccess: () => refreshAll() });

  // Same rules as the server (features/clubs/rules.ts): only what is allowed is offered.
  const canSetClubRole = clubRoleChangeError(me, target, "ADMIN") === null;
  const canTransfer = transferOwnershipError(me, target) === null;
  const canManageSections = sectionRoleChangeError(me, target) === null;
  const canRemove = removeMemberError({ ...me, coachesSection: false }, { ...target, sectionRole: "NO_CLUB" }) === null;
  const hasActions = canSetClubRole || canTransfer || canManageSections || canRemove;
  const pending = setRole.isPending || setSection.isPending || remove.isPending || transfer.isPending;

  return (
    <li className="flex items-center gap-3 py-3">
      <InitialsAvatar name={member.name} src={member.image} className="size-9 text-xs" />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2 font-medium">
          <span className="truncate">{member.name}</span>
          {member.role !== "MEMBER" && (
            <Badge variant={member.role === "OWNER" ? "default" : "outline"}>
              {member.role === "OWNER" ? <Crown className="size-3" /> : <Shield className="size-3" />}
              {clubRoleLabels[member.role]}
            </Badge>
          )}
        </div>
        <div className="flex flex-wrap gap-1">
          {member.sections.map((section) => (
            <Badge key={section.teamId} variant="secondary" className="font-normal">
              {sectionName.get(section.teamId)} · {teamRoleLabels[section.role]}
            </Badge>
          ))}
        </div>
      </div>

      {hasActions && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-8" disabled={pending} aria-label={`Actions pour ${member.name}`}>
              <MoreVertical className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel>{member.name}</DropdownMenuLabel>
            {canManageSections &&
              data.sections.map((section) => {
                const current = member.sections.find((s) => s.teamId === section.id);
                return (
                  <DropdownMenuSub key={section.id}>
                    <DropdownMenuSubTrigger>
                      {section.name}
                      {current && <span className="ml-auto text-xs text-muted-foreground">{teamRoleLabels[current.role]}</span>}
                    </DropdownMenuSubTrigger>
                    <DropdownMenuPortal>
                      <DropdownMenuSubContent>
                        {(["COACH", "PLAYER"] as const).map((role) => (
                          <DropdownMenuItem
                            key={role}
                            disabled={current?.role === role}
                            onClick={() => setSection.mutate({ clubMemberId: member.id, teamId: section.id, role })}
                          >
                            {role === "COACH" ? "Entraîneur" : "Joueur"}
                          </DropdownMenuItem>
                        ))}
                        {current && member.sections.length > 1 && (
                          <DropdownMenuItem
                            onClick={() => setSection.mutate({ clubMemberId: member.id, teamId: section.id, role: null })}
                          >
                            Retirer de la section
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuSubContent>
                    </DropdownMenuPortal>
                  </DropdownMenuSub>
                );
              })}
            {canSetClubRole && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() =>
                    setRole.mutate({ clubMemberId: member.id, role: member.role === "ADMIN" ? "MEMBER" : "ADMIN" })
                  }
                >
                  <Shield className="size-4" />
                  {member.role === "ADMIN" ? "Retirer administrateur" : "Nommer administrateur"}
                </DropdownMenuItem>
              </>
            )}
            {canTransfer && (
              <DropdownMenuItem
                onClick={async () => {
                  const ok = await confirm({
                    title: `Transférer le club à ${member.name} ?`,
                    description: "Il devient propriétaire du club. Tu restes administrateur.",
                    confirmLabel: "Transférer",
                  });
                  if (ok) transfer.mutate(member.id);
                }}
              >
                <Crown className="size-4" /> Transférer la propriété
              </DropdownMenuItem>
            )}
            {canRemove && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onClick={async () => {
                    const ok = await confirm({
                      title: `Retirer ${member.name} du club ?`,
                      description: "Il quitte toutes ses sections et les salons du club.",
                      confirmLabel: "Retirer",
                    });
                    if (ok) remove.mutate(member.id);
                  }}
                >
                  <UserMinus className="size-4" /> Retirer du club
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}

    </li>
  );
}
