import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource-variable/newsreader/wght-italic.css";
import "./style.css";
import "./studio.css";
import "./release.css";
export const metadata = {
  title: "FIVE — TapeFour launch planning",
  description: "Compare complete sets and rehearse a private round.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
