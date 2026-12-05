import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    try {
      const savedDark = localStorage.getItem("pms-theme") === "dark";
      document.documentElement.classList.toggle("dark", savedDark);
      setDark(savedDark);
    } catch {
      // Appearance controls remain usable when browser storage is unavailable.
    }
  }, []);

  const toggleTheme = () => {
    const nextDark = !dark;
    setDark(nextDark);
    document.documentElement.classList.toggle("dark", nextDark);
    try {
      localStorage.setItem("pms-theme", nextDark ? "dark" : "light");
    } catch {
      // Keep the selected appearance for this session even without storage.
    }
  };

  return (
    <Button
      variant="plain"
      size="plain"
      type="button"
      onClick={toggleTheme}
      aria-label="Dark mode"
      aria-pressed={dark}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
    >
      {dark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
    </Button>
  );
}