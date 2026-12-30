import "./globals.css";
import "@fontsource-variable/inter/index.css";
import { Shell } from "@/components/shell";
export const metadata = {
  title: "PhishGuard – AI URL Detection",
  description: "Kiểm tra trước khi nhấp.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
