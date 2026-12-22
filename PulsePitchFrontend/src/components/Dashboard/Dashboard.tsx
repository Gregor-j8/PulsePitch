import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { LayoutDashboard, Search } from "lucide-react";
import { UserProfileDTO } from "../../types";
import { Button, PageHeader } from "../ui";
import { UpcomingEventsWidget } from "./UpcomingEventsWidget";
import { TeamsWidget } from "./TeamsWidget";
import { MessagesWidget } from "./MessagesWidget";
import { ActivityWidget } from "./ActivityWidget";

interface DashboardProps {
  loggedInUser: UserProfileDTO;
  refreshLoggedInUser: () => Promise<void>;
}

export default function Dashboard({ loggedInUser, refreshLoggedInUser }: DashboardProps) {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={format(new Date(), "EEEE, d MMMM")}
        title={`Welcome back, ${loggedInUser.firstName}`}
        subtitle="Here's what's happening across your teams this week."
        icon={LayoutDashboard}
        actions={
          <Button variant="outline" size="sm" onClick={() => navigate("/teams")}>
            <Search className="mr-2 h-4 w-4" />
            Find a team
          </Button>
        }
      />

      <section className="w-full">
        <UpcomingEventsWidget loggedInUser={loggedInUser} refreshLoggedInUser={refreshLoggedInUser} />
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-10 gap-6">
        <div className="h-full lg:col-span-3">
          <TeamsWidget loggedInUser={loggedInUser} />
        </div>
        <div className="h-full lg:col-span-4">
          <ActivityWidget loggedInUser={loggedInUser} />
        </div>
        <div className="h-full lg:col-span-3">
          <MessagesWidget loggedInUser={loggedInUser} />
        </div>
      </section>
    </div>
  );
}
