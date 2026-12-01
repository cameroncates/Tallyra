import { ChevronsUpDown, LogOut } from "lucide-react";
import { Suspense } from "react";
import { Menu } from "@/shared/ui/menu";
import { SubmitButton } from "@/shared/ui/submit-button";
import { signOutOfTallyra } from "../application/actions";
import { getCurrentUser, type CurrentUser } from "../application/current-user";

type UserMenuPlacement = "sidebar" | "header";

function Avatar({ label }: { label: string }) {
  return (
    <span
      aria-hidden="true"
      className="bg-accent-soft text-accent font-display flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
    >
      {label.charAt(0).toUpperCase()}
    </span>
  );
}

function UserIdentity({ user }: { user: CurrentUser }) {
  const displayName = user.name ?? user.email;

  return (
    <span className="flex min-w-0 flex-1 flex-col text-left">
      <span className="text-ink truncate text-sm font-semibold">
        {displayName}
      </span>
      {user.name ? (
        <span className="text-muted truncate text-xs">{user.email}</span>
      ) : null}
    </span>
  );
}

/** The menu's options. New account actions (e.g. dark mode) are added here. */
function AccountMenuItems() {
  return (
    <form action={signOutOfTallyra}>
      <SubmitButton
        role="menuitem"
        variant="menu-item"
        pendingChildren={
          <>
            <LogOut className="size-5" aria-hidden="true" />
            Signing out…
          </>
        }
      >
        <LogOut className="size-5" aria-hidden="true" />
        Sign out
      </SubmitButton>
    </form>
  );
}

interface UserMenuViewProps {
  user: CurrentUser;
  placement: UserMenuPlacement;
}

export function UserMenuView({ user, placement }: UserMenuViewProps) {
  const displayName = user.name ?? user.email;

  if (placement === "header") {
    return (
      <Menu
        placement="below-end"
        triggerLabel={`Account menu for ${displayName}`}
        triggerClassName="hover:bg-surface-muted aria-expanded:bg-surface-muted flex size-11 items-center justify-center rounded-xl transition-colors"
        trigger={<Avatar label={displayName} />}
      >
        <div className="border-border mb-1.5 flex items-center gap-3 border-b px-3 pt-1.5 pb-3">
          <UserIdentity user={user} />
        </div>
        <AccountMenuItems />
      </Menu>
    );
  }

  return (
    <div className="border-border border-t pt-4">
      <Menu
        placement="above-stretch"
        triggerLabel={`Account menu for ${displayName}`}
        triggerClassName="hover:bg-surface-muted aria-expanded:bg-surface-muted flex min-h-14 w-full items-center gap-3 rounded-xl px-3 py-2 transition-colors"
        trigger={
          <>
            <Avatar label={displayName} />
            <UserIdentity user={user} />
            <ChevronsUpDown
              className="text-muted size-4 shrink-0"
              aria-hidden="true"
            />
          </>
        }
      >
        <AccountMenuItems />
      </Menu>
    </div>
  );
}

async function UserMenu({ placement }: { placement: UserMenuPlacement }) {
  const user = await getCurrentUser();
  return <UserMenuView user={user} placement={placement} />;
}

/** Same footprint as the loaded trigger, so nothing shifts when it streams in. */
function UserMenuSkeleton({ placement }: { placement: UserMenuPlacement }) {
  if (placement === "header") {
    return (
      <span
        aria-hidden="true"
        className="flex size-11 animate-pulse items-center justify-center"
      >
        <span className="bg-surface-muted size-9 rounded-full" />
      </span>
    );
  }

  return (
    <div aria-hidden="true" className="border-border border-t pt-4">
      <div className="flex min-h-14 animate-pulse items-center gap-3 px-3 py-2">
        <span className="bg-surface-muted size-9 rounded-full" />
        <span className="bg-surface-muted h-4 flex-1 rounded" />
      </div>
    </div>
  );
}

/**
 * The session is read at request time, so it streams in behind its own boundary
 * while the rest of the shell stays static and renders instantly.
 */
export function SidebarUserMenu() {
  return (
    <Suspense fallback={<UserMenuSkeleton placement="sidebar" />}>
      <UserMenu placement="sidebar" />
    </Suspense>
  );
}

export function HeaderUserMenu() {
  return (
    <Suspense fallback={<UserMenuSkeleton placement="header" />}>
      <UserMenu placement="header" />
    </Suspense>
  );
}
