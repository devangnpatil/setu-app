import type { Metadata } from "next";
import { Suspense } from "react";
import Script from "next/script";
import { SessionProvider } from "@/components/session-provider";
import { GoogleAnalytics } from "@/components/google-analytics";
import { ServiceWorkerRegistration } from "@/components/service-worker-registration";
import "./globals.css";

const themeScript = `(function(){try{var theme=localStorage.getItem("setu-theme");if(theme!=="dark"&&theme!=="light"){theme=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}document.documentElement.dataset.theme=theme;document.documentElement.style.colorScheme=theme;}catch(error){var fallback=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=fallback;document.documentElement.style.colorScheme=fallback;}})();`;

export const metadata: Metadata = {
  title: {
    default: "Setu",
    template: "%s · Setu",
  },
  description: "A thoughtful place to share and connect.",
  appleWebApp: {
    capable: true,
    title: "Setu",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      {
        url: "/icons/setu-icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      { url: "/icons/setu-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/setu-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      {
        url: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
};

export const viewport = {
  themeColor: "#c2410c",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const containerId = process.env.NEXT_PUBLIC_GTM_ID;

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {containerId && (
          <Script
            id="google-tag-manager"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'? '&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${containerId}');`,
            }}
          />
        )}
      </head>
      <body>
        {containerId && (
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${containerId}`}
              height="0"
              width="0"
              style={{ display: "none", visibility: "hidden" }}
            />
          </noscript>
        )}
        <SessionProvider>
          <ServiceWorkerRegistration />
          {children}
        </SessionProvider>
        <footer className="copyright">
          <span>© 2026</span>
          <a
            href="https://work-kappa-azure.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Devang Patil
          </a>
        </footer>
        {containerId && (
          <Suspense fallback={null}>
            <GoogleAnalytics />
          </Suspense>
        )}
      </body>
    </html>
  );
}

