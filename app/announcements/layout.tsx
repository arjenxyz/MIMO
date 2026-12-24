import { dockThemeCss, dockThemeScript } from "@/lib/dockThemes";
import { FilmPlayer } from "./Film";
import { ThemeOnPage } from "./Themes";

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
