import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TournamentHub Pro — Premium Esports Tournaments",
  description:
    "Join real-money esports tournaments across PUBG, BGMI, Free Fire and more. Win prizes, climb leaderboards, and compete with the best in India.",
  keywords: [
    "esports",
    "tournaments",
    "PUBG",
    "BGMI",
    "Free Fire",
    "real money gaming",
    "India",
  ],
  authors: [{ name: "TournamentHub Pro" }],
  icons: {
    icon: "/logo.svg",
  },
  openGraph: {
    title: "TournamentHub Pro",
    description: "Premium real-money esports tournament platform",
    siteName: "TournamentHub Pro",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "TournamentHub Pro",
    description: "Premium real-money esports tournament platform",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
        <Toaster />
        <SonnerToaster />
      </body>
    </html>
  );
}
