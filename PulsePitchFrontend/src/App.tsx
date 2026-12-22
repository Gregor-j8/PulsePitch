import ApplicationViews from "./components/ApplicationViews";
import { useEffect, useState } from "react";
import { tryGetLoggedInUser } from "./managers/authManagers";
import { FullPageLoader } from "./components/LoadingPage";
import { UserProfileDTO } from "./types";

function App() {
  const [loggedInUser, setLoggedInUser] = useState<UserProfileDTO | null | undefined>(undefined);

  useEffect(() => {
    tryGetLoggedInUser()
      .then(setLoggedInUser)
      .catch(() => setLoggedInUser(null));
  }, []);

  if (loggedInUser === undefined) {
    return <FullPageLoader />;
  }

  const refreshLoggedInUser = async (): Promise<void> => {
    const user = await tryGetLoggedInUser();
    setLoggedInUser(user);
  };

  return (
    <ApplicationViews
      loggedInUser={loggedInUser}
      setLoggedInUser={setLoggedInUser}
      refreshLoggedInUser={refreshLoggedInUser}
    />
  );
}

export default App;
