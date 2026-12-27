import type { ReactNode } from "react";
// The theme comes first, before any other CSS.
import "../theme/grayham-theme.css";
import "./contrast.css";

export const metadata = {
  title: "Fillup",
  description: "Fill in an English form just by talking in your own language.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
