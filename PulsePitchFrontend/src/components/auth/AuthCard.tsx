import React from 'react';
import { CalendarDays, ClipboardList, Goal, Users } from 'lucide-react';

interface AuthCardProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
}

const highlights = [
  { icon: Users, text: 'Manage rosters, staff and join requests' },
  { icon: CalendarDays, text: 'Schedule training, events and matches' },
  { icon: ClipboardList, text: 'Plan formations and walk through set pieces' },
];

export const AuthCard = ({ children, title, subtitle }: AuthCardProps) => {
  return (
    <div className="flex min-h-screen bg-neutral-50">
      <aside className="pitch-stripes relative hidden w-[45%] flex-col justify-between p-12 text-white lg:flex">
        <div className="flex items-center gap-2 text-xl font-bold">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15">
            <Goal className="h-5 w-5" />
          </span>
          PulsePitch
        </div>
        <div>
          <h2 className="text-4xl font-bold leading-tight text-balance">Run your team from kickoff to final whistle.</h2>
          <ul className="mt-8 space-y-4">
            {highlights.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-primary-50">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15">
                  <Icon className="h-4 w-4" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-primary-100">Team management for clubs, coaches and players.</p>
      </aside>

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2 text-xl font-bold text-neutral-900 lg:hidden">
            <Goal className="h-6 w-6 text-primary-600" />
            PulsePitch
          </div>
          <h1 className="text-3xl font-bold text-neutral-900">{title}</h1>
          {subtitle && <p className="mt-2 text-neutral-500">{subtitle}</p>}
          <div className="mt-8 space-y-6">{children}</div>
        </div>
      </main>
    </div>
  );
};
