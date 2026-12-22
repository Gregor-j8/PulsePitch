import { useMemo, useState } from "react";
import { ClipboardList, Clock, Play, Plus, Search, Users } from "lucide-react";
import { Button, Card, EmptyState, Input, Select } from "../ui";
import { UserProfileDTO } from "../../types";
import { DrillDTO } from "../../types/drills";
import { useDrillCategories, useDrills, useMyTeamsForDrills } from "../../hooks/useDrills";
import { DrillDetailModal } from "./DrillDetailModal";
import { CreateDrillModal } from "./CreateDrillModal";
import { formatPlayers } from "./drillFormat";
import { getThumbnailUrl } from "./videoEmbed";

interface DrillLibraryProps {
  loggedInUser: UserProfileDTO;
}

export const DrillLibrary = ({ loggedInUser }: DrillLibraryProps) => {
  const { data: myTeams = [] } = useMyTeamsForDrills(loggedInUser.id);
  const { data: categories = [] } = useDrillCategories();

  const [chosenTeamId, setChosenTeamId] = useState<number | undefined>();
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [selectedDrill, setSelectedDrill] = useState<DrillDTO | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const teamId = chosenTeamId ?? myTeams[0]?.teamId;
  const { data: drills = [], isLoading, isError } = useDrills({ teamId });

  const visibleDrills = useMemo(() => {
    const term = search.trim().toLowerCase();
    return drills.filter((drill) => {
      if (category && drill.category !== category) return false;
      if (!term) return true;
      return drill.title.toLowerCase().includes(term) || drill.description.toLowerCase().includes(term);
    });
  }, [drills, category, search]);

  const isCoach = loggedInUser.roles?.includes("Coach") || loggedInUser.roles?.includes("Admin");

  const teamOptions = myTeams.map((pt) => ({ value: pt.teamId, label: pt.team?.name ?? `Team ${pt.teamId}` }));
  const categoryOptions = [{ value: "", label: "All categories" }, ...categories.map((c) => ({ value: c, label: c }))];

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">Drill Library</h1>
          <p className="text-neutral-600">Starter drills for everyone, plus drills your team has added.</p>
        </div>
        {isCoach && teamId && (
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus className="w-4 h-4 mr-2 inline" />
            Add team drill
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {teamOptions.length > 0 && (
          <Select
            label="Team"
            value={teamId ?? ""}
            onChange={(e) => setChosenTeamId(Number(e.target.value))}
            options={teamOptions}
          />
        )}
        <Select
          label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          options={categoryOptions}
        />
        <div className="relative">
          <Input
            label="Search"
            placeholder="Search drills"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Search className="w-4 h-4 text-neutral-400 absolute right-3 bottom-3 pointer-events-none" />
        </div>
      </div>

      {isLoading && <p className="text-neutral-600">Loading drills...</p>}
      {isError && <p className="text-danger-600">Couldn't load drills. Check that you're logged in.</p>}

      {!isLoading && !isError && visibleDrills.length === 0 && (
        <EmptyState
          icon={ClipboardList}
          title="No drills found"
          description="Try a different category or search term."
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {visibleDrills.map((drill) => {
          const thumbnailUrl = drill.videoUrl ? getThumbnailUrl(drill.videoUrl) : null;
          return (
            <Card
              key={drill.id}
              variant="interactive"
              onClick={() => setSelectedDrill(drill)}
              className="overflow-hidden flex flex-col"
            >
              {thumbnailUrl && (
                <div className="relative aspect-video bg-neutral-900">
                  <img src={thumbnailUrl} alt="" loading="lazy" className="w-full h-full object-cover" />
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="w-12 h-12 rounded-full bg-black/60 flex items-center justify-center">
                      <Play className="w-6 h-6 text-white fill-white ml-0.5" />
                    </span>
                  </span>
                </div>
              )}
              <div className="p-5 flex flex-col gap-3 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-semibold text-neutral-900">{drill.title}</h2>
                  {!drill.isStarter && (
                    <span className="shrink-0 text-xs font-medium px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                      Team drill
                    </span>
                  )}
                </div>
                <span className="self-start text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  {drill.category}
                </span>
                <p className="text-sm text-neutral-600 line-clamp-3">{drill.description}</p>
                <div className="mt-auto flex gap-4 text-sm text-neutral-500">
                  <span className="flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    {drill.durationMinutes} min
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="w-4 h-4" />
                    {formatPlayers(drill)}
                  </span>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {selectedDrill && (
        <DrillDetailModal
          drill={selectedDrill}
          canDelete={!!isCoach && !selectedDrill.isStarter}
          onClose={() => setSelectedDrill(null)}
        />
      )}

      {isCreateOpen && teamId && (
        <CreateDrillModal teamId={teamId} categories={categories} onClose={() => setIsCreateOpen(false)} />
      )}
    </div>
  );
};
