import { LucideIcon } from "lucide-react";

export interface TabItem<TKey extends string> {
  key: TKey;
  label: string;
  icon?: LucideIcon;
  badge?: number;
}

interface TabsProps<TKey extends string> {
  items: TabItem<TKey>[];
  activeKey: TKey;
  onChange: (key: TKey) => void;
  ariaLabel: string;
}

export const Tabs = <TKey extends string>({ items, activeKey, onChange, ariaLabel }: TabsProps<TKey>) => {
  return (
    <div role="tablist" aria-label={ariaLabel} className="-mb-px flex gap-6 overflow-x-auto">
      {items.map(({ key, label, icon: Icon, badge }) => {
        const isActive = key === activeKey;
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(key)}
            className={`flex items-center gap-2 whitespace-nowrap border-b-2 py-3 text-sm font-medium transition-colors ${
              isActive
                ? "border-primary-600 text-primary-700"
                : "border-transparent text-neutral-500 hover:border-neutral-300 hover:text-neutral-800"
            }`}
          >
            {Icon && <Icon className="h-4 w-4" />}
            {label}
            {badge !== undefined && badge > 0 && (
              <span className="rounded-full bg-accent-100 px-2 py-0.5 text-xs font-semibold text-accent-700">{badge}</span>
            )}
          </button>
        );
      })}
    </div>
  );
};
