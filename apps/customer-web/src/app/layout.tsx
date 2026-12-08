import "./globals.css";
import React from "react";
import { AuthProvider } from "@repo/api";
import { Navbar } from "../components/Navbar";
import { BottomNav } from "../components/BottomNav";
import { WebThemeProvider } from "../components/WebThemeProvider";

export const metadata = {
  title: "Real Estate MVP | Imperial Emerald Luxury Homes",
  description: "Discover RERA-verified luxury residences, villas, and rentals with transparent pricing.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var pref = window.localStorage.getItem('re-theme-pref');
                  var isDark = pref === 'dark' || (pref === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
                  if (isDark) {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                  }
                } catch (e) {}
                try {
                  function cleanBis() {
                    var els = document.querySelectorAll('[bis_skin_checked], [bis_frame_id]');
                    for (var i = 0; i < els.length; i++) {
                      els[i].removeAttribute('bis_skin_checked');
                      els[i].removeAttribute('bis_frame_id');
                    }
                  }
                  cleanBis();
                  if (typeof MutationObserver !== 'undefined') {
                    var obs = new MutationObserver(function() {
                      cleanBis();
                    });
                    if (document.documentElement) {
                      obs.observe(document.documentElement, {
                        attributes: true,
                        subtree: true,
                        attributeFilter: ['bis_skin_checked', 'bis_frame_id']
                      });
                    }
                  }
                  var origError = console.error;
                  console.error = function() {
                    var msg = Array.prototype.slice.call(arguments).join(' ');
                    if (msg.indexOf('bis_skin_checked') !== -1 || (msg.indexOf('hydration') !== -1 && msg.indexOf('bis_skin') !== -1)) {
                      return;
                    }
                    origError.apply(console, arguments);
                  };
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body
        className="min-h-screen bg-[#FAF9F6] dark:bg-[#121110] text-[#1C1917] dark:text-[#F5F4F0] flex flex-col transition-colors duration-200"
        suppressHydrationWarning
      >
        <WebThemeProvider>
          <AuthProvider>
            <Navbar />
            {/* Main Content */}
            <main className="flex-1 flex flex-col pb-20 md:pb-0" suppressHydrationWarning>
              {children}
            </main>

            {/* Footer */}
            <footer
              className="bg-white dark:bg-[#181614] border-t border-[#E7E5E0] dark:border-[#2E2B27] py-8 mt-auto hidden md:block transition-colors duration-200"
              suppressHydrationWarning
            >
              <div
                className="container mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-[#57534E] dark:text-[#A8A29E]"
                suppressHydrationWarning
              >
                <span>
                  &copy; {new Date().getFullYear()} Real Estate App MVP. Crafted in Warm Limestone &amp; Imperial Emerald.
                </span>
                <span className="text-xs text-[#78716C] dark:text-[#A8A29E]">
                  Zero Buyer Brokerage &middot; RERA Verified Listings
                </span>
              </div>
            </footer>

            {/* Mobile Bottom Navigation */}
            <BottomNav />
          </AuthProvider>
        </WebThemeProvider>
      </body>
    </html>
  );
}
