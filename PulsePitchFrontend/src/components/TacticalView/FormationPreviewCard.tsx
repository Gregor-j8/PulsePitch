import { motion } from "framer-motion"
import { FormationsDTO } from "../../types/dtos"

interface FormationPreviewCardProps {
  formation: FormationsDTO
  onClick: () => void
}

const PITCH_WIDTH = 1000
const PITCH_HEIGHT = 700
const FALLBACK_PLAYER_COLOR = "#60A5FA"

export const FormationPreviewCard = ({ formation, onClick }: FormationPreviewCardProps) => {
  const playerCount = formation.players?.length || 0

  return (
    <motion.div
      onClick={onClick}
      whileHover={{ scale: 1.02, boxShadow: "0 10px 40px rgba(0,0,0,0.15)" }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
      className="bg-surface border border-neutral-200 rounded-lg p-4 cursor-pointer hover:border-primary-500 transition-all duration-200"
    >
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-sm text-neutral-500">
          <span className="font-medium text-primary-600 truncate">{formation.template || formation.name}</span>
          <span>•</span>
          <span className="flex-shrink-0">{playerCount} players</span>
        </div>

        <div className="relative w-full aspect-[10/7] rounded-lg overflow-hidden bg-gradient-to-b from-[#5fb830] to-[#68c241]">
          <div className="absolute inset-0">
            {[...Array(8)].map((_, i) => (
              <div
                key={i}
                className="absolute h-full"
                style={{
                  left: `${i * 12.5}%`,
                  width: '12.5%',
                  backgroundColor: i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'transparent'
                }}
              />
            ))}
          </div>

          <svg
            className="absolute inset-0 w-full h-full"
            viewBox={`0 0 ${PITCH_WIDTH} ${PITCH_HEIGHT}`}
            preserveAspectRatio="xMidYMid meet"
          >
            <rect x="0" y="0" width={PITCH_WIDTH} height={PITCH_HEIGHT} fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="6" />
            <line x1={PITCH_WIDTH / 2} y1="0" x2={PITCH_WIDTH / 2} y2={PITCH_HEIGHT} stroke="rgba(255,255,255,0.3)" strokeWidth="4" />
            <circle cx={PITCH_WIDTH / 2} cy={PITCH_HEIGHT / 2} r="90" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="4" />

            {formation.players?.map((player, index) => (
              <g key={player.id || index}>
                <circle cx={player.x + 3} cy={player.y + 3} r="20" fill="rgba(0,0,0,0.3)" />
                <circle
                  cx={player.x}
                  cy={player.y}
                  r="20"
                  fill={player.color || FALLBACK_PLAYER_COLOR}
                  stroke="white"
                  strokeWidth="4"
                />
              </g>
            ))}
          </svg>

          <div className="absolute bottom-2 right-2 bg-black/40 backdrop-blur-sm px-2 py-1 rounded text-white text-xs font-bold">
            {formation.template || formation.name}
          </div>
        </div>

        <div className="text-xs text-neutral-500 text-center">
          Click to view and edit
        </div>
      </div>
    </motion.div>
  )
}
