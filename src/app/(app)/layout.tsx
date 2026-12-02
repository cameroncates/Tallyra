import { HeaderUserMenu, SidebarUserMenu } from "@/modules/auth/ui/user-menu";
import { AppShell } from "@/shared/ui/app-shell/app-shell";
import { ToastProvider } from "@/shared/ui/toast";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <ToastProvider>
      <AppShell
        sidebarFooter={<SidebarUserMenu />}
        headerActions={<HeaderUserMenu />}
      >
        {children}
      </AppShell>
    </ToastProvider>
  );
}
