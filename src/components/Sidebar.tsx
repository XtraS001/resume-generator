"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  LayoutDashboard,
  FileUp,
  User as UserIcon,
  Palette,
  Sparkles,
  LogOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/profile/upload", label: "Upload Resume", icon: FileUp },
  { href: "/profile", label: "My Profile", icon: UserIcon },
  { href: "/style", label: "Style Reference", icon: Palette },
  { href: "/generate", label: "Generate", icon: Sparkles },
];

export function Sidebar() {
  const pathname = usePathname();
  const { data: session, status } = useSession();

  const isAuthPage = pathname?.startsWith("/auth");
  if (isAuthPage) return null;

  return (
    <aside className="hidden w-60 shrink-0 border-r bg-muted/30 md:flex md:flex-col">
      <div className="flex h-16 items-center border-b px-6">
        <Link href="/" className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          <span className="font-semibold">Resume AI</span>
        </Link>
      </div>
      <nav className="flex-1 space-y-1 p-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname?.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t p-3">
        {status === "authenticated" && session?.user ? (
          <div className="space-y-2">
            <div className="px-3 py-1 text-xs text-muted-foreground">
              <div className="truncate font-medium text-foreground">
                {session.user.name ?? session.user.email}
              </div>
              {session.user.name && (
                <div className="truncate">{session.user.email}</div>
              )}
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start"
              onClick={() => signOut({ callbackUrl: "/" })}
            >
              <LogOut className="mr-2 h-4 w-4" />
              Sign out
            </Button>
          </div>
        ) : (
          <div className="space-y-2 px-1">
            <Button size="sm" className="w-full" asChild>
              <Link href="/auth/login">Sign in</Link>
            </Button>
            <Button size="sm" variant="outline" className="w-full" asChild>
              <Link href="/auth/register">Register</Link>
            </Button>
          </div>
        )}
      </div>
    </aside>
  );
}
