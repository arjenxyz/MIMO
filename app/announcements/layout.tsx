import { dockThemeCss, dockThemeScript } from "@/lib/dockThemes";
import { titled } from "@/lib/metadata";
import { FilmPlayer } from "./Film";
import { ThemeOnPage } from "./Themes";

export const metadata = titled("The Dock", "MIMO’s community: chat, watch together and grow your own land.");

export default function DockLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: dockThemeCss }} />
      <script dangerouslySetInnerHTML={{ __html: dockThemeScript }} />
      <ThemeOnPage />
      <FilmPlayer />
      {children}
    </>
  );
}
