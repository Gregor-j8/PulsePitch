import { useState } from "react";
import { KeyRound, Plus, Search, Users } from "lucide-react";
import { usePublicTeams, useSearchPublicTeams } from "../../hooks/useTeams";
import { PublicTeamSearchDTO, UserProfileDTO } from "../../types";
import { getAllMemberships } from "../../utils/teamMembership";
import { CreateTeamModal } from "../Modals/CreateTeamModals";
import { JoinTeamModal } from "../Modals/JoinTeamModal";
import { JoinTeamConfirmModal } from "../Modals/JoinTeamConfirmModal";
import { LoadingSpinner } from "../LoadingPage";
import { Button, Card, EmptyState, PageHeader } from "../ui";
import { TeamCard } from "./TeamCard";

const MIN_SEARCH_LENGTH = 2;

interface FindTeamProps {
  loggedInUser: UserProfileDTO;
  refreshLoggedInUser: () => Promise<void>;
}

type OpenModal = "join-with-code" | "create" | null;

export const FindTeam = ({ loggedInUser, refreshLoggedInUser }: FindTeamProps) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [openModal, setOpenModal] = useState<OpenModal>(null);
  const [selectedTeam, setSelectedTeam] = useState<PublicTeamSearchDTO | null>(null);

  const isSearching = searchTerm.trim().length >= MIN_SEARCH_LENGTH;
  const { data: allTeams, isLoading: loadingAll } = usePublicTeams();
  const { data: searchResults, isLoading: loadingSearch } = useSearchPublicTeams(isSearching ? searchTerm.trim() : "");

  const myTeamIds = new Set(getAllMemberships(loggedInUser).map((membership) => membership.teamId));
  const teams = (isSearching ? searchResults : allTeams)?.filter((team) => !myTeamIds.has(team.id));
  const isLoading = isSearching ? loadingSearch : loadingAll;

  return (
    <>
      <PageHeader
        title="Find a Team"
        subtitle="Browse public teams, join a private team with a code, or start your own."
        icon={Search}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpenModal("join-with-code")}>
              <KeyRound className="mr-2 h-4 w-4" />
              Join with code
            </Button>
            <Button size="sm" onClick={() => setOpenModal("create")}>
              <Plus className="mr-2 h-4 w-4" />
              Create team
            </Button>
          </>
        }
      />

      <div className="relative mb-6">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400" />
        <label htmlFor="team-search" className="sr-only">
          Search public teams
        </label>
        <input
          id="team-search"
          type="search"
          placeholder="Search public teams by name..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full rounded-xl border border-neutral-200 bg-surface py-3 pl-12 pr-4 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
        />
        {searchTerm.length > 0 && !isSearching && (
          <p className="mt-2 text-sm text-neutral-500">Type at least {MIN_SEARCH_LENGTH} characters to search.</p>
        )}
      </div>

      {isLoading ? (
        <LoadingSpinner label="Loading teams..." />
      ) : teams && teams.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {teams.map((team) => (
            <TeamCard key={team.id} team={team} onClick={() => setSelectedTeam(team)} />
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState
            icon={Users}
            title={isSearching ? "No teams match your search" : "No public teams to join"}
            description={
              isSearching
                ? "Try a different name, or ask the team's manager for their join code."
                : "Ask a manager for a join code, or create your own team."
            }
            actionLabel={isSearching ? "Clear search" : "Create team"}
            onAction={isSearching ? () => setSearchTerm("") : () => setOpenModal("create")}
          />
        </Card>
      )}

      {openModal === "create" && (
        <CreateTeamModal loggedInUser={loggedInUser} onClose={() => setOpenModal(null)} onJoined={refreshLoggedInUser} />
      )}
      {openModal === "join-with-code" && (
        <JoinTeamModal loggedInUser={loggedInUser} onClose={() => setOpenModal(null)} onJoined={refreshLoggedInUser} />
      )}
      {selectedTeam && (
        <JoinTeamConfirmModal
          team={selectedTeam}
          loggedInUser={loggedInUser}
          onClose={() => setSelectedTeam(null)}
          onJoined={refreshLoggedInUser}
        />
      )}
    </>
  );
};
