import { ReactNode } from "react";
import { LucideIcon } from "lucide-react";

interface PageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  eyebrow?: ReactNode;
  icon?: LucideIcon;
  actions?: ReactNode;
  children?: ReactNode;
}

export const PageHeader = ({ title, subtitle, eyebrow, icon: Icon, actions, children }: PageHeaderProps) => {
  return (
    <header className="mb-6 overflow-hidden rounded-xl border border-neutral-200 bg-surface shadow-sm">
      <div className="pitch-stripes h-1.5" />
      <div className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex min-w-0 items-center gap-4">
          {Icon && (
            <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700 ring-1 ring-primary-100">
              <Icon className="h-6 w-6" />
            </div>
          )}
          <div className="min-w-0">
            {eyebrow && (
              <p className="mb-0.5 text-xs font-semibold uppercase tracking-wider text-primary-700">{eyebrow}</p>
            )}
            <h1 className="truncate text-2xl font-bold text-neutral-900">{title}</h1>
            {subtitle && <p className="mt-0.5 text-sm text-neutral-500">{subtitle}</p>}
          </div>
        </div>
        {actions && <div className="flex flex-shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children && <div className="border-t border-neutral-100 px-5 sm:px-6">{children}</div>}
    </header>
  );
};
