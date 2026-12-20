import { useState } from "react";
import { register } from "../../managers/authManagers";
import { Link, useNavigate } from "react-router-dom";
import { AuthCard } from "./AuthCard";
import { Input } from "../ui/Input";
import { Button } from "../ui/Button";
import { UserProfileDTO, RegisterCredentials } from "../../types";

interface RegisterProps {
  setLoggedInUser: (user: UserProfileDTO | null) => void;
}

export default function Register({ setLoggedInUser }: RegisterProps) {
  const [firstName, setFirstName] = useState<string>("");
  const [lastName, setLastName] = useState<string>("");
  const [userName, setUserName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [confirmPassword, setConfirmPassword] = useState<string>("");
  const [errors, setErrors] = useState<string[]>([]);
  const [passwordMismatch, setPasswordMismatch] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      setPasswordMismatch(true);
      return;
    }

    const newUser: RegisterCredentials = {
      firstName,
      lastName,
      userName,
      email,
      password,
      address: "",
    };

    setIsSubmitting(true);
    setErrors([]);
    register(newUser)
      .then((user) => {
        if ('errors' in user && user.errors) {
          setErrors(user.errors);
        } else {
          setLoggedInUser(user as UserProfileDTO);
          navigate("/");
        }
      })
      .catch(() => setErrors(["Couldn't reach the server. Please try again."]))
      .finally(() => setIsSubmitting(false));
  };

  return (
    <AuthCard title="Create your account" subtitle="Join PulsePitch to find a team or start your own.">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="First Name"
            type="text"
            autoComplete="given-name"
            required
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
          />
          <Input
            label="Last Name"
            type="text"
            autoComplete="family-name"
            required
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
          />
        </div>
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          label="User Name"
          type="text"
          autoComplete="username"
          required
          value={userName}
          onChange={(e) => setUserName(e.target.value)}
        />
        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => {
            setPasswordMismatch(false);
            setPassword(e.target.value);
          }}
        />
        <Input
          label="Confirm Password"
          type="password"
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={(e) => {
            setPasswordMismatch(false);
            setConfirmPassword(e.target.value);
          }}
          error={passwordMismatch ? "Passwords do not match!" : ""}
        />
        {errors.map((e, i) => (
          <p key={i} className="text-danger-600 text-sm">
            {e}
          </p>
        ))}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          disabled={passwordMismatch}
          loading={isSubmitting}
        >
          Create account
        </Button>
      </form>
      <p className="text-sm text-center text-neutral-600">
        Already signed up?{" "}
        <Link to="/login" className="text-primary-600 hover:underline font-medium">
          Log in here
        </Link>
      </p>
    </AuthCard>
  );
}