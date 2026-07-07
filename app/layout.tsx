import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "VoiceLeads AI",
  description: "Outbound voice calling & lead intelligence platform",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" style={{ backgroundColor: "#111110", colorScheme: "dark" }}>
      <body
        className="antialiased"
        style={{ backgroundColor: "#111110", color: "#EAEAE8", minHeight: "100vh" }}
      >
        {children}
      </body>
    </html>
  );
}
