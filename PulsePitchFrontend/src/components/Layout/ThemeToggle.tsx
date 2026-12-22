import { Monitor, Moon, Sun } from "lucide-react";
import { ThemePreference, useTheme } from "../../hooks/useTheme";

const OPTIONS: { key: ThemePreference; label: string; icon: typeof Sun }[] = [
  { key: "light", label: "Light", icon: Sun },
  { key: "dark", label: "Dark", icon: Moon },
  { key: "system", label: "System", icon: Monitor },
];

export const ThemeToggle = () => {
  const { preference, setPreference } = useTheme();
  return (
    <div role="radiogroup" aria-label="Colour theme" className="grid grid-cols-3 gap-1 rounded-lg bg-sidebar-hover p-1">
      {OPTIONS.map(({ key, label, icon: Icon }) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={preference === key}
          title={label}
          onClick={() => setPreference(key)}
          className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors ${
            preference === key ? "bg-sidebar text-white shadow-sm" : "text-sidebar-muted hover:text-sidebar-text"
          }`}
        >
          <Icon className="h-3.5 w-3.5" />
          {label}
        </button>
      ))}
    </div>
  );
};
