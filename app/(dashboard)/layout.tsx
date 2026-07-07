"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/* ── Nav definition ───────────────────────────────────────────────────────── */
const NAV = [
  {
    href: "/dashboard",
    label: "Dashboard",
    exact: true,
    icon: (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
        <rect x="1" y="1" width="6.5" height="6.5" rx="1.5" fill="currentColor" />
        <rect x="8.5" y="1" width="6.5" height="6.5" rx="1.5" fill="currentColor" />
        <rect x="1" y="8.5" width="6.5" height="6.5" rx="1.5" fill="currentColor" />
        <rect x="8.5" y="8.5" width="6.5" height="6.5" rx="1.5" fill="currentColor" />
      </svg>
    ),
  },
  {
    href: "/campaigns",
    label: "Campaigns",
    exact: false,
    icon: (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
        <path d="M2 12V5.5L8 2L14 5.5V12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M5.5 12V9.5C5.5 8.67 6.17 8 7 8H9C9.83 8 10.5 8.67 10.5 9.5V12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
    ),
  },
  {
    href: "/leads",
    label: "Leads",
    exact: false,
    icon: (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
        <circle cx="6" cy="5" r="3" stroke="currentColor" strokeWidth="1.5"/>
        <path d="M1 13.5C1 11.01 3.24 9 6 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
        <circle cx="12" cy="11" r="3" stroke="currentColor" strokeWidth="1.5"/>
        <path d="M12 9.5V11L13 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
  },
  {
    href: "/calls",
    label: "Calls",
    exact: false,
    icon: (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
        <path d="M3.5 2.5C3.5 2.22 3.72 2 4 2H6.11C6.32 2 6.5 2.14 6.56 2.34L7.35 5.32C7.41 5.52 7.33 5.73 7.15 5.84L5.97 6.64C6.86 8.52 7.48 9.14 9.36 10.03L10.16 8.85C10.27 8.67 10.48 8.59 10.68 8.65L13.66 9.44C13.86 9.5 14 9.68 14 9.89V12C14 12.28 13.78 12.5 13.5 12.5C7.15 12.5 2 7.35 2 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
    ),
  },
  {
    href: "/meetings",
    label: "Meetings",
    exact: false,
    icon: (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
        <rect x="2" y="3.5" width="12" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.5"/>
        <path d="M2 7H14" stroke="currentColor" strokeWidth="1.5"/>
        <path d="M5.5 1.5V4M10.5 1.5V4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
    ),
  },
  {
    href: "/settings",
    label: "Settings",
    exact: false,
    icon: (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
        <circle cx="8" cy="8" r="2.5" stroke="currentColor" strokeWidth="1.5"/>
        <path d="M8 1.5V3.5M8 12.5V14.5M3.2 3.2L4.5 4.5M11.5 11.5L12.8 12.8M1.5 8H3.5M12.5 8H14.5M3.2 12.8L4.5 11.5M11.5 4.5L12.8 3.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
    ),
  },
];

/* ── Sidebar Link ─────────────────────────────────────────────────────────── */
function NavLink({
  href,
  label,
  icon,
  isActive,
}: {
  href: string;
  label: string;
  icon: React.ReactNode;
  isActive: boolean;
}) {
  return (
    <Link
      href={href}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "9px",
        height: "34px",
        padding: "0 10px",
        borderRadius: "7px",
        fontSize: "13px",
        fontWeight: isActive ? 600 : 500,
        color: isActive ? "#EAEAE8" : "#737370",
        background: isActive ? "#2A2A28" : "transparent",
        textDecoration: "none",
        transition: "background 0.1s ease, color 0.1s ease",
        position: "relative",
      }}
      onMouseEnter={(e) => {
        if (!isActive) {
          e.currentTarget.style.background = "rgba(255,255,255,0.05)";
          e.currentTarget.style.color = "#A0A09D";
        }
      }}
      onMouseLeave={(e) => {
        if (!isActive) {
          e.currentTarget.style.background = "transparent";
          e.currentTarget.style.color = "#737370";
        }
      }}
    >
      <span style={{ color: isActive ? "#2383E2" : "#6A6A67", flexShrink: 0 }}>
        {icon}
      </span>
      {label}
      {isActive && (
        <span
          style={{
            position: "absolute",
            right: "10px",
            width: "4px",
            height: "16px",
            background: "#2383E2",
            borderRadius: "2px",
          }}
        />
      )}
    </Link>
  );
}

/* ── Main layout ──────────────────────────────────────────────────────────── */
export default function AppLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div
      style={{
        display: "flex",
        height: "100vh",
        overflow: "hidden",
        backgroundColor: "#111110",
      }}
    >
      {/* ── Sidebar ─────────────────────────────────────────────────────── */}
      <aside
        style={{
          width: "224px",
          minWidth: "224px",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#1C1C1B",
          borderRight: "1px solid rgba(255,255,255,0.07)",
          overflow: "hidden",
        }}
      >
        {/* Brand */}
        <div
          style={{
            height: "52px",
            display: "flex",
            alignItems: "center",
            padding: "0 14px",
            borderBottom: "1px solid rgba(255,255,255,0.07)",
            flexShrink: 0,
          }}
        >
          <Link
            href="/dashboard"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              textDecoration: "none",
            }}
          >
            <div
              style={{
                width: "28px",
                height: "28px",
                borderRadius: "8px",
                background: "#2383E2",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                boxShadow: "0 2px 8px rgba(35,131,226,0.5)",
              }}
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path d="M1 7H3M3 4V10M5 5V9M7 2V12M9 5V9M11 4V10M13 7H11" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            </div>
            <span
              style={{
                fontSize: "14px",
                fontWeight: 700,
                color: "#EAEAE8",
                letterSpacing: "-0.02em",
              }}
            >
              VoiceLeads AI
            </span>
          </Link>
        </div>

        {/* Section: Main */}
        <nav style={{ flex: 1, overflowY: "auto", padding: "10px 8px 0" }}>
          <p
            style={{
              fontSize: "10px",
              fontWeight: 600,
              color: "#454542",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              padding: "0 10px",
              marginBottom: "4px",
            }}
          >
            Main
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            {NAV.slice(0, 4).map(({ href, label, icon, exact }) => {
              const isActive = exact ? pathname === href : pathname.startsWith(href);
              return (
                <NavLink key={href} href={href} label={label} icon={icon} isActive={isActive} />
              );
            })}
          </div>

          <div style={{ height: "1px", background: "rgba(255,255,255,0.07)", margin: "10px 0" }} />

          <p
            style={{
              fontSize: "10px",
              fontWeight: 600,
              color: "#454542",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              padding: "0 10px",
              marginBottom: "4px",
            }}
          >
            Work
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            {NAV.slice(4).map(({ href, label, icon, exact }) => {
              const isActive = exact ? pathname === href : pathname.startsWith(href);
              return (
                <NavLink key={href} href={href} label={label} icon={icon} isActive={isActive} />
              );
            })}
          </div>

          <div style={{ height: "1px", background: "rgba(255,255,255,0.07)", margin: "10px 0" }} />

          {/* Admin */}
          <NavLink
            href="/admin"
            label="Admin"
            isActive={pathname.startsWith("/admin")}
            icon={
              <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
                <path d="M8 1.5L9.5 5.5L14 6L11 8.5L11.8 13L8 11L4.2 13L5 8.5L2 6L6.5 5.5L8 1.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
              </svg>
            }
          />
        </nav>

        {/* User footer */}
        <div
          style={{
            padding: "10px 8px",
            borderTop: "1px solid rgba(255,255,255,0.07)",
            flexShrink: 0,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "9px",
              height: "36px",
              padding: "0 10px",
              borderRadius: "7px",
              cursor: "pointer",
              transition: "background 0.1s",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.05)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
          >
            <div
              style={{
                width: "24px",
                height: "24px",
                borderRadius: "50%",
                background: "#2383E2",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "11px",
                fontWeight: 700,
                color: "white",
                flexShrink: 0,
              }}
            >
              A
            </div>
            <span style={{ fontSize: "12.5px", fontWeight: 500, color: "#737370", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              Agency
            </span>
          </div>
        </div>
      </aside>

      {/* ── Main content ──────────────────────────────────────────────────── */}
      <main
        style={{
          flex: 1,
          overflowY: "auto",
          backgroundColor: "#111110",
        }}
      >
        {children}
      </main>
    </div>
  );
}
