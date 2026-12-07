import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Archivo, Source_Serif_4 } from "next/font/google";

const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo", display: "swap" });
const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-source-serif", display: "swap", style: ["normal", "italic"] });
import { AuthProvider } from "@/contexts/AuthContext";
import { Toaster } from "react-hot-toast";

export const metadata: Metadata = {
  title: "Leading Lights Global Network",
  description: "Discover your purpose, grow as a leader, and connect with a global community.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Leading Lights",
  },
};

export const viewport: Viewport = {
  themeColor: "#8b2635",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${archivo.variable} ${serif.variable}`}>
      <body>
        <AuthProvider>
          {children}
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 4000,
              style: {
                background: "#161617",
                color: "#f5f2ea",
                borderRadius: "10px",
                fontSize: "14px",
              },
            }}
          />
        </AuthProvider>
      </body>
    </html>
  );
}
