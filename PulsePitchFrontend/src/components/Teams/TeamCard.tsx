import { PublicTeamSearchDTO } from "../../types";
import { ArrowRight, Shield, UserCheck, Users } from "lucide-react";

interface TeamCardProps {
  team: PublicTeamSearchDTO;
  onClick: () => void;
}

export const TeamCard = ({ team, onClick }: TeamCardProps) => {
  const staffNames = [...(team.managerNames ?? []), ...(team.coachNames ?? [])];

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full flex-col overflow-hidden rounded-xl border border-neutral-200 bg-surface text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-primary-500"
    >
      <div className="pitch-stripes h-1.5 w-full" />
      <div className="flex flex-1 flex-col p-5">
        <div className="mb-4 flex items-start gap-3">
          <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-700">
            <Shield className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-lg font-bold text-neutral-900">{team.name}</h3>
            {staffNames.length > 0 && (
              <p className="flex items-center gap-1 truncate text-sm text-neutral-500">
                <UserCheck className="h-3.5 w-3.5 flex-shrink-0" />
                {staffNames.join(", ")}
              </p>
            )}
          </div>
        </div>

        <div className="mt-auto flex items-center justify-between">
          <div className="flex items-center gap-3 text-sm text-neutral-600">
            <span className="flex items-center gap-1">
              <Users className="h-4 w-4" />
              {team.memberCount} {team.memberCount === 1 ? "member" : "members"}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                team.requiresApproval ? "bg-accent-100 text-accent-700" : "bg-primary-100 text-primary-700"
              }`}
            >
              {team.requiresApproval ? "Approval required" : "Instant join"}
            </span>
          </div>
          <ArrowRight className="h-4 w-4 text-neutral-400 transition-transform group-hover:translate-x-0.5 group-hover:text-primary-600" />
        </div>
      </div>
    </button>
  );
};
