import { getInitials } from "../../utils/initials";

interface AvatarProps {
  firstName?: string;
  lastName?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeStyles = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-16 w-16 text-xl",
};

export const Avatar = ({ firstName, lastName, size = "md", className = "" }: AvatarProps) => (
  <div
    aria-hidden="true"
    className={`flex flex-shrink-0 items-center justify-center rounded-full bg-primary-100 font-semibold text-primary-800 ${sizeStyles[size]} ${className}`}
  >
    {getInitials(firstName, lastName)}
  </div>
);
