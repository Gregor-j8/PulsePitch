import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { login } from "../../managers/authManagers";
import { AuthCard } from "./AuthCard";
import { Input } from "../ui/Input";
import { Button } from "../ui/Button";
import { UserProfileDTO } from "../../types";

interface LoginProps {
  setLoggedInUser: (user: UserProfileDTO | null) => void;
}

export default function Login({ setLoggedInUser }: LoginProps) {
  const navigate = useNavigate();
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMessage("");
    try {
      const user = await login(email, password);
      if (!user) {
        setErrorMessage("Incorrect email or password.");
        return;
      }
      setLoggedInUser(user);
      navigate("/");
    } catch {
      setErrorMessage("Couldn't reach the server. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthCard title="Welcome back" subtitle="Log in to manage your teams.">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          id="login-email"
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          id="login-password"
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {errorMessage && (
          <p role="alert" className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-700">
            {errorMessage}
          </p>
        )}
        <Button type="submit" variant="primary" size="lg" fullWidth loading={isSubmitting}>
          Log in
        </Button>
      </form>
      <p className="text-sm text-center text-neutral-600">
        New to PulsePitch?{" "}
        <Link to="/register" className="text-primary-600 hover:underline font-medium">
          Create an account
        </Link>
      </p>
    </AuthCard>
  );
}
