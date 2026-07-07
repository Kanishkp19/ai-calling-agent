import type { ReactNode } from "react";
import Link from "next/link";

const NAV = [
  { href: "/dashboard",  label: "Dashboard",  icon: "▦" },
  { href: "/campaigns",  label: "Campaigns",  icon: "📡" },
  { href: "/leads",      label: "Leads",      icon: "👥" },
  { href: "/calls",      label: "Calls",      icon: "📞" },
  { href: "/meetings",   label: "Meetings",   icon: "📅" },
  { href: "/settings",   label: "Settings",   icon: "⚙️" },
];

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-screen bg-[#0A0A0B] text-[#F1F1F3] overflow-hidden">
      {/* Sidebar */}
      <aside className="w-[220px] shrink-0 flex flex-col border-r border-[#2A2A2E] bg-[#0A0A0B]">
        <div className="h-14 flex items-center px-5 border-b border-[#2A2A2E]">
          <span className="text-sm font-bold text-[#F1F1F3] tracking-tight">VoiceLeads AI</span>
        </div>
        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          {NAV.map(({ href, label, icon }) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 h-9 px-3 rounded-lg text-sm text-[#8B8B96] hover:text-[#F1F1F3] hover:bg-[#222226] transition-colors group"
            >
              <span className="text-base">{icon}</span>
              {label}
            </Link>
          ))}
        </nav>
        {/* Super admin link — hidden for non-admins in real app */}
        <div className="p-3 border-t border-[#2A2A2E]">
          <Link
            href="/admin"
            className="flex items-center gap-3 h-9 px-3 rounded-lg text-sm text-[#55555F] hover:text-[#8B8B96] hover:bg-[#222226] transition-colors"
          >
            <span>🔧</span> Admin
          </Link>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
}
