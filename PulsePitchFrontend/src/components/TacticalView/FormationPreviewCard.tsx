import { Users } from "lucide-react";
import { FormationsDTO } from "../../types/dtos";

interface FormationPreviewCardProps {
  formation: FormationsDTO;
  onOpen: () => void;
}

const PITCH_WIDTH = 1000;
const PITCH_HEIGHT = 700;
const FALLBACK_PLAYER_COLOR = "#60A5FA";
const LINE_COLOR = "rgba(255,255,255,0.35)";
const TOUCHLINE_INSET = (5 / 130) * PITCH_WIDTH;

export const FormationPreviewCard = ({ formation, onOpen }: FormationPreviewCardProps) => {
  const playerCount = formation.players?.length ?? 0;

  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex flex-col overflow-hidden rounded-xl border border-neutral-200 bg-surface text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary-400 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
    >
      <div className="relative aspect-[10/7] w-full bg-[#4fa52a]">
        <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 ${PITCH_WIDTH} ${PITCH_HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
          {[...Array(10)].map((_, stripe) => (
            <rect key={stripe} x={stripe * 100} y="0" width="100" height={PITCH_HEIGHT} fill={stripe % 2 === 0 ? "#5fb830" : "#68c241"} />
          ))}
          <rect x={TOUCHLINE_INSET} y="3" width={PITCH_WIDTH - TOUCHLINE_INSET * 2} height={PITCH_HEIGHT - 6} fill="none" stroke={LINE_COLOR} strokeWidth="5" />
          <line x1={PITCH_WIDTH / 2} y1="0" x2={PITCH_WIDTH / 2} y2={PITCH_HEIGHT} stroke={LINE_COLOR} strokeWidth="4" />
          <circle cx={PITCH_WIDTH / 2} cy={PITCH_HEIGHT / 2} r="80" fill="none" stroke={LINE_COLOR} strokeWidth="4" />
          {formation.players?.map((player, index) => (
            <circle
              key={player.id || index}
              cx={player.x}
              cy={player.y}
              r="20"
              fill={player.color || FALLBACK_PLAYER_COLOR}
              stroke="white"
              strokeWidth="4"
            />
          ))}
        </svg>
        {formation.template && (
          <span className="absolute left-3 top-3 rounded-md bg-black/45 px-2 py-0.5 text-xs font-bold text-white backdrop-blur-sm">
            {formation.template}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <p className="truncate font-semibold text-neutral-900 group-hover:text-primary-700">{formation.name || formation.template || "Untitled formation"}</p>
        {formation.description && <p className="line-clamp-2 text-sm text-neutral-500">{formation.description}</p>}
        <p className="mt-auto flex items-center gap-1.5 pt-2 text-xs text-neutral-500">
          <Users className="h-3.5 w-3.5" />
          {playerCount} {playerCount === 1 ? "player" : "players"}
        </p>
      </div>
    </button>
  );
};
