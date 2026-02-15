import type { Metadata } from "next";
import { Bricolage_Grotesque, Azeret_Mono } from "next/font/google";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { AuthProvider } from "@/components/auth/auth-provider";
import { MeshBackground } from "@/components/ui/mesh-background";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display",
});

const azeret = Azeret_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "useai.dev",
  description:
    "Track, measure, and share your AI-assisted development workflow. Local-first MCP server with cryptographically signed stats.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${bricolage.variable} ${azeret.variable}`}
    >
      <body className="min-h-screen bg-bg-base text-text-primary antialiased font-[family-name:var(--font-body)]">
        <MeshBackground />
        <AuthProvider>
          <div className="relative z-10">
            <Header />
            <main>{children}</main>
            <Footer />
          </div>
        </AuthProvider>
      </body>
    </html>
  );
}
