import { HeaderUserMenu, SidebarUserMenu } from "@/modules/auth/ui/user-menu";
import { AppShell } from "@/shared/ui/app-shell/app-shell";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AppShell
      sidebarFooter={<SidebarUserMenu />}
      headerActions={<HeaderUserMenu />}
    >
      {children}
    </AppShell>
  );
}
