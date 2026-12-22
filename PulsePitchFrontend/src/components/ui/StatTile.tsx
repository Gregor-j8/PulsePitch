import { ReactNode } from "react";
import { LucideIcon } from "lucide-react";

interface StatTileProps {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  hint?: ReactNode;
  tone?: "primary" | "accent" | "neutral";
}

const toneStyles = {
  primary: "bg-primary-50 text-primary-700",
  accent: "bg-accent-50 text-accent-700",
  neutral: "bg-neutral-100 text-neutral-600",
};

export const StatTile = ({ label, value, icon: Icon, hint, tone = "primary" }: StatTileProps) => (
  <div className="rounded-xl border border-neutral-200 bg-surface p-5 shadow-sm">
    <div className="flex items-center justify-between">
      <p className="text-sm font-medium text-neutral-500">{label}</p>
      <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${toneStyles[tone]}`}>
        <Icon className="h-5 w-5" />
      </div>
    </div>
    <p className="mt-3 text-3xl font-bold text-neutral-900">{value}</p>
    {hint && <p className="mt-1 text-xs text-neutral-500">{hint}</p>}
  </div>
);
