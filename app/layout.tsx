import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import { Shell } from "@/components/shell";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: "Gifting ERP",
  description: "Inventory and billing",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
        <Suspense><Shell>{children}</Shell></Suspense>
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
