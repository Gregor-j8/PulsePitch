import { toast } from "react-toastify";
import { format } from "date-fns";
import { Check, Trophy, X } from "lucide-react";
import { useRespondToMatchRequest, useUserMatchRequests } from "../../hooks/useMatchRequest";
import { MatchRequestDTO, UserProfileDTO } from "../../types";
import { getActiveMemberships, isTeamStaff } from "../../utils/teamMembership";
import { Button, Card, EmptyState } from "../ui";
import { LoadingSpinner } from "../LoadingPage";

interface MatchRequestProps {
  loggedInUser: UserProfileDTO;
}

type Decision = "accepted" | "rejected";

const isPending = (status?: string | null) => !status || status.toLowerCase() === "pending";

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-accent-100 text-accent-700",
  accepted: "bg-primary-50 text-primary-700",
  rejected: "bg-danger-50 text-danger-700",
};

export const MatchRequest = ({ loggedInUser }: MatchRequestProps) => {
  const { data: matchRequests, isLoading } = useUserMatchRequests(loggedInUser.id);
  const respond = useRespondToMatchRequest();
  const staffTeamIds = new Set(getActiveMemberships(loggedInUser).filter((m) => isTeamStaff(m.role)).map((m) => m.teamId));

  const answer = async (match: MatchRequestDTO, decision: Decision) => {
    try {
      await respond.mutateAsync({ matchId: match.id, messageData: { status: decision } });
      toast.success(decision === "accepted" ? "Match accepted." : "Match request declined.");
    } catch {
      toast.error("Couldn't send your answer. Please try again.");
    }
  };

  if (isLoading) return <LoadingSpinner label="Loading match requests..." />;

  if (!matchRequests?.length) {
    return (
      <Card>
        <EmptyState
          icon={Trophy}
          title="No match requests"
          description="Requests from other teams show up here. To challenge a team, use New on the calendar and pick Match."
        />
      </Card>
    );
  }

  const sorted = [...matchRequests].sort((a, b) => Number(isPending(b.status)) - Number(isPending(a.status)) || new Date(a.proposedDate).getTime() - new Date(b.proposedDate).getTime());

  return (
    <Card className="divide-y divide-neutral-100">
      {sorted.map((match) => {
        const statusKey = isPending(match.status) ? "pending" : match.status.toLowerCase();
        const canAnswer = isPending(match.status) && match.awayTeam?.id !== undefined && staffTeamIds.has(match.awayTeam.id);
        const isAnswering = respond.isPending && respond.variables?.matchId === match.id;
        return (
          <div key={match.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-accent-100 text-accent-700">
              <Trophy className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-neutral-900">
                {match.homeTeam?.name ?? "Home"} <span className="font-normal text-neutral-400">vs</span> {match.awayTeam?.name ?? "Away"}
              </p>
              <p className="text-sm text-neutral-500">{format(new Date(match.proposedDate), "EEEE d MMMM yyyy · p")}</p>
              {match.message && <p className="mt-1 text-sm text-neutral-600">"{match.message}"</p>}
            </div>
            {canAnswer ? (
              <div className="flex gap-2">
                <Button size="sm" variant="ghost" className="text-danger-600 hover:bg-danger-50" disabled={isAnswering} onClick={() => void answer(match, "rejected")}>
                  <X className="mr-1 h-4 w-4" />
                  Decline
                </Button>
                <Button size="sm" loading={isAnswering} onClick={() => void answer(match, "accepted")}>
                  <Check className="mr-1 h-4 w-4" />
                  Accept
                </Button>
              </div>
            ) : (
              <span className={`self-start rounded-full px-2.5 py-1 text-xs font-semibold capitalize sm:self-center ${STATUS_STYLES[statusKey] ?? "bg-neutral-100 text-neutral-600"}`}>
                {statusKey === "pending" ? "Awaiting reply" : statusKey}
              </span>
            )}
          </div>
        );
      })}
    </Card>
  );
};
