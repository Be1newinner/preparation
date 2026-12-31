import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono, Newsreader } from "next/font/google";
import { AiChat } from "@/components/ai-chat";
import { LaraLink } from "@/components/lara-link";
import { ClaudeAccountMenu } from "@/components/claude-account-menu";
import { AppSidebar } from "@/components/app-sidebar";
import { ModeToggle } from "@/components/mode-toggle";
import { PageAnnotations } from "@/components/page-annotations";
import { SectionTabs } from "@/components/section-tabs";
import { SwrProvider } from "@/components/swr-provider";
import { ThemeProvider } from "@/components/theme-provider";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { WindowControls } from "@/components/window-controls";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

// Serif for page titles and long-form headings (the "study desk" voice); variable, with optical sizes
const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  axes: ["opsz"],
  style: ["normal", "italic"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Prep", template: "%s · Prep" },
  description: "SDE-2 interview prep dashboard",
};

export const dynamic = "force-dynamic";

export default function RootLayout({ children }: LayoutProps<"/">) {
  const canAskClaude = !process.env.VERCEL || Boolean(process.env.ANTHROPIC_API_KEY);
  return (
    // next-themes sets the theme class on <html> before React hydrates
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${newsreader.variable} antialiased`} suppressHydrationWarning>
      <body>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-1.5 focus:text-sm focus:font-medium focus:ring-2 focus:ring-ring"
        >
          Skip to main content
        </a>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <SwrProvider>
            <TooltipProvider>
              <SidebarProvider>
                <AppSidebar />
                <SidebarInset className="min-w-0">
                  {/* In the frameless desktop app this header is the title bar: drag it to move the window */}
                  <header className="app-drag-region sticky top-0 z-10 flex h-12 shrink-0 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur">
                    <SidebarTrigger className="-ml-1" />
                    <div className="ml-auto flex items-center gap-1.5">
                      {canAskClaude && (
                        <Suspense>
                          <AiChat hosted={Boolean(process.env.VERCEL)} />
                        </Suspense>
                      )}
                      {!process.env.VERCEL && <LaraLink />}
                      <ClaudeAccountMenu />
                      <ModeToggle />
                      <WindowControls />
                    </div>
                  </header>
                  <main id="main-content" className="mx-auto w-full max-w-5xl min-w-0 has-data-[wide-page]:max-w-none px-4 py-6 md:px-8">
                    <Suspense>
                      <SectionTabs />
                    </Suspense>
                    <PageAnnotations canAskClaude={canAskClaude}>{children}</PageAnnotations>
                  </main>
                </SidebarInset>
              </SidebarProvider>
            </TooltipProvider>
          </SwrProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
