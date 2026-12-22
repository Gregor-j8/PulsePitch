import { useNavigate } from "react-router-dom";
import { MapPin } from "lucide-react";
import { Card, EmptyState } from "./ui";

export const NotFound = () => {
  const navigate = useNavigate();
  return (
    <Card>
      <EmptyState
        icon={MapPin}
        title="Page not found"
        description="That page is off the pitch. Check the address or head back to your dashboard."
        actionLabel="Back to dashboard"
        onAction={() => navigate("/")}
      />
    </Card>
  );
};
