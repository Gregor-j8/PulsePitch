import { useNavigate } from "react-router-dom";
import { Activity, LucideIcon, MessageSquare, Trophy, UserPlus, Users } from "lucide-react";
import { Card } from "../ui/Card";
import { EmptyState, SkeletonRows } from "../ui";
import { useMyActivity } from "../../hooks/useActivity";
import { getRelativeTime } from "../../utils/dateFormat";
import { ActivityItemDTO, ActivityType, UserProfileDTO } from "../../types";

interface ActivityWidgetProps {
  loggedInUser: UserProfileDTO;
}

interface ActivityStyle {
  icon: LucideIcon;
  iconClassName: string;
  linkTo: (item: ActivityItemDTO) => string;
}

const teamPath = (item: ActivityItemDTO, section: string) => (item.teamId ? `/teams/${item.teamId}${section}` : "/teams");

const ACTIVITY_STYLES: Record<ActivityType, ActivityStyle> = {
  game_result: { icon: Trophy, iconClassName: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300", linkTo: () => "/calendar" },
  join_request: { icon: UserPlus, iconClassName: "bg-purple-100 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300", linkTo: (item) => teamPath(item, "/settings") },
  member_joined: { icon: Users, iconClassName: "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300", linkTo: (item) => teamPath(item, "/roster") },
  message: { icon: MessageSquare, iconClassName: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300", linkTo: () => "/inbox" },
};

const OUTCOME_CLASSNAMES: Record<string, string> = {
  Win: "bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300",
  Draw: "bg-neutral-100 text-neutral-700",
  Loss: "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300",
};

export const ActivityWidget = ({ }: ActivityWidgetProps) => {
  const navigate = useNavigate();
  const { data: activity, isLoading, isError } = useMyActivity();

  return (
    <Card className="flex h-full min-h-[280px] flex-col p-6">
      <div className="mb-6 flex justify-between items-center flex-shrink-0">
        <h2 className="text-lg font-semibold text-neutral-900">Activity</h2>
      </div>

      {isLoading ? (
        <SkeletonRows count={5} label="Loading activity" />
      ) : isError ? (
        <div className="flex items-center justify-center flex-1">
          <div className="text-neutral-500 text-sm">Couldn't load activity right now.</div>
        </div>
      ) : !activity || activity.length === 0 ? (
        <div className="flex-1 flex items-center justify-center">
          <EmptyState icon={Activity} title="No Recent Activity" description="Results, join requests, and messages for your teams will show up here." />
        </div>
      ) : (
        <ul className="flex-1 space-y-2 overflow-y-auto max-h-[420px]">
          {activity.map((item, index) => (
            <ActivityRow key={`${item.type}-${item.occurredAt}-${index}`} item={item} onOpen={navigate} />
          ))}
        </ul>
      )}
    </Card>
  );
};

interface ActivityRowProps {
  item: ActivityItemDTO;
  onOpen: (path: string) => void;
}

export const ActivityRow = ({ item, onOpen }: ActivityRowProps) => {
  const style = ACTIVITY_STYLES[item.type] ?? ACTIVITY_STYLES.message;
  const Icon = style.icon;
  const outcomeClassName = item.type === "game_result" && item.detail ? OUTCOME_CLASSNAMES[item.detail] : undefined;

  return (
    <li>
      <button
        className="w-full text-left p-3 rounded-lg border border-neutral-200 hover:bg-neutral-50 transition-colors"
        onClick={() => onOpen(style.linkTo(item))}
      >
        <div className="flex items-start gap-3">
          <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${style.iconClassName}`}>
            <Icon className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-medium text-neutral-900 text-sm truncate">{item.title}</h3>
              {outcomeClassName && (
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${outcomeClassName}`}>
                  {item.detail}
                </span>
              )}
            </div>
            {item.detail && !outcomeClassName && (
              <p className="text-xs text-neutral-600 truncate mt-0.5">{item.detail}</p>
            )}
            <p className="text-xs text-neutral-400 mt-0.5">{getRelativeTime(item.occurredAt)}</p>
          </div>
        </div>
      </button>
    </li>
  );
};
