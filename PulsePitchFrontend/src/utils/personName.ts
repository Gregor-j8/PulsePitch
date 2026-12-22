interface NamedPerson {
  firstName?: string | null;
  lastName?: string | null;
}

export const getFullName = (person?: NamedPerson | null, fallback = "Unknown user"): string =>
  `${person?.firstName ?? ""} ${person?.lastName ?? ""}`.trim() || fallback;
