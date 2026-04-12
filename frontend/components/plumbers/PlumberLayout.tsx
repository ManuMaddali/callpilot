import Link from "next/link";
import { useRouter } from "next/router";
import type { ReactNode } from "react";
import { useState } from "react";
import { Bug, ChevronRight, LayoutDashboard, LogOut, Menu, Moon, Phone, Settings, X } from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/useAuth";
import { usePlumberTheme } from "@/hooks/usePlumberTheme";
import { BRAND_NAME } from "@/lib/brand";
import { cn } from "@/lib/utils";

type NavLink = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
};

const OWNER_EMAIL = "manumaddali1999@gmail.com";

const baseNav: NavLink[] = [
  { href: "/plumbers/app/overview", label: "Overview", icon: LayoutDashboard },
  { href: "/plumbers/app/calls", label: "Calls", icon: Phone },
  { href: "/plumbers/app/calltrace", label: "CallTrace", icon: Bug },
  { href: "/plumbers/app/after-hours", label: "After-hours", icon: Moon },
  { href: "/plumbers/app/settings", label: "Settings", icon: Settings },
];

export default function PlumberLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { isAuthenticated, isLoading, logout, user } = useAuth();
  usePlumberTheme();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const isOwner = (user?.email || "").toLowerCase() === OWNER_EMAIL;
  const navItems = isOwner ? [...baseNav, { href: "/owner/plumbers", label: "Owner", icon: Settings }] : baseNav;

  const currentPage = navItems.find((item) => router.pathname === item.href)?.label || "Dashboard";
  const userInitial = (user?.name?.charAt(0) ?? user?.email?.charAt(0) ?? "?").toUpperCase();
  const userName = user?.name || user?.email || "Account";

  const handleLogout = () => {
    logout();
    void router.push("/plumbers");
  };

  return (
    <div className="plumber-theme min-h-screen bg-background">
      {sidebarOpen ? (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}

      <aside
        className={cn(
          "fixed top-0 left-0 z-50 h-full w-64 bg-card border-r border-border transform transition-transform duration-200 ease-in-out lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex flex-col h-full">
          <div className="h-16 flex items-center justify-between px-6 border-b border-border">
            <Link href="/plumbers/app/overview" className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
                <Phone className="w-4 h-4 text-primary-foreground" />
              </div>
              <span className="font-semibold text-foreground">{BRAND_NAME}</span>
            </Link>
            <button
              type="button"
              data-slot="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-muted-foreground hover:text-foreground"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1">
            {navItems.map((item) => {
              const isActive =
                router.pathname === item.href ||
                (item.href === "/plumbers/app/calltrace" && router.pathname.startsWith("/plumbers/app/calltrace"));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                  )}
                >
                  <item.icon className="w-5 h-5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 h-16 bg-background/80 backdrop-blur-md border-b border-border">
          <div className="h-full px-4 lg:px-8 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                type="button"
                data-slot="button"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden text-muted-foreground hover:text-foreground"
              >
                <Menu className="w-6 h-6" />
              </button>

              <div className="flex items-center gap-2 text-sm">
                <span className="text-muted-foreground hidden sm:inline">Dashboard</span>
                <ChevronRight className="w-4 h-4 text-muted-foreground hidden sm:inline" />
                <span className="font-medium text-foreground">{currentPage}</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {isLoading ? <span className="text-xs text-muted-foreground">Checking access…</span> : null}
              {isAuthenticated ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="relative h-9 w-9 rounded-full">
                      <Avatar className="h-9 w-9 border border-border">
                        <AvatarFallback className="bg-secondary text-foreground text-sm">{userInitial}</AvatarFallback>
                      </Avatar>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-56" align="end">
                    <div className="px-2 py-1.5">
                      <p className="text-sm font-medium text-foreground">{userName}</p>
                      <p className="text-xs text-muted-foreground">{user?.email ?? ""}</p>
                    </div>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link href="/plumbers/app/settings" className="cursor-pointer">
                        <Settings className="mr-2 h-4 w-4" />
                        Settings
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive cursor-pointer"
                      onClick={handleLogout}
                    >
                      <LogOut className="mr-2 h-4 w-4" />
                      Log out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
            </div>
          </div>
        </header>

        <main className="p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
