"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftIcon,
  CoffeeIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  PlusCircleIcon,
  ShieldCheckIcon,
  StoreIcon,
  UserCogIcon,
  UsersIcon,
} from "lucide-react";

import { logoutAction } from "@/actions/auth.actions";
import { cn } from "@/lib/utils";

const NAV = [
  { title: "Overview & Revenue", href: "/admin", icon: LayoutDashboardIcon },
  { title: "Restaurants", href: "/admin/restaurants", icon: StoreIcon },
  { title: "Onboard Restaurant", href: "/admin/restaurants/new", icon: PlusCircleIcon },
  { title: "Users & Roles", href: "/admin/users", icon: UsersIcon },
  { title: "Working Staff", href: "/admin/staff", icon: UserCogIcon },
  { title: "Platform Audit", href: "/admin/audit", icon: ShieldCheckIcon },
] as const;

const isActive = (pathname: string, href: string): boolean => {
  if (href === "/admin") return pathname === "/admin";
  if (href === "/admin/restaurants") {
    return (
      pathname === "/admin/restaurants" ||
      (pathname.startsWith("/admin/restaurants/") &&
        !pathname.startsWith("/admin/restaurants/new"))
    );
  }
  return pathname.startsWith(href);
};

export function AdminNav() {
  const pathname = usePathname();

  return (
    <aside className="bg-sidebar text-sidebar-foreground flex w-60 shrink-0 flex-col border-r">
      <div className="flex h-14 items-center gap-2 border-b px-4">
        <CoffeeIcon className="text-primary size-5" aria-hidden />
        <span className="font-semibold">ElitaleRestro</span>
        <span className="bg-primary/10 text-primary rounded px-1.5 py-0.5 text-[10px] font-semibold">
          Admin
        </span>
      </div>
      <nav className="flex flex-1 flex-col gap-1 p-3">
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              isActive(pathname, item.href)
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
            )}
          >
            <item.icon className="size-4" aria-hidden />
            {item.title}
          </Link>
        ))}
        <div className="mt-auto flex flex-col gap-1 border-t pt-3">
          <Link
            href="/dashboard"
            className="text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors"
          >
            <ArrowLeftIcon className="size-4" aria-hidden />
            Go to POS
          </Link>
          <form action={logoutAction}>
            <button
              type="submit"
              className="text-destructive hover:bg-destructive/10 flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-medium transition-colors"
            >
              <LogOutIcon className="size-4" aria-hidden />
              Log out
            </button>
          </form>
        </div>
      </nav>
    </aside>
  );
}
