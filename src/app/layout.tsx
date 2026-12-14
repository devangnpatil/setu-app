import type { Metadata } from "next";
import { SessionProvider } from "@/components/session-provider";
import "./globals.css";

const themeScript = `(function(){try{var theme=localStorage.getItem("setu-theme");if(theme!=="dark"&&theme!=="light"){theme=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}document.documentElement.dataset.theme=theme;document.documentElement.style.colorScheme=theme;}catch(error){var fallback=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=fallback;document.documentElement.style.colorScheme=fallback;}})();`;

export const metadata: Metadata = {
  title: {
    default: "Setu",
    template: "%s · Setu",
  },
  description: "A thoughtful place to share and connect.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}

