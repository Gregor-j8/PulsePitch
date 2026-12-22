import { useState } from "react";
import { toast } from "react-toastify";
import { Search } from "lucide-react";
import { MIN_USER_SEARCH_LENGTH, useUserSearch } from "../../hooks/useUserProfile";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { useCreateChatRoom } from "../../hooks/useChatRoom";
import { ChatRoomDTO, UserProfileDTO } from "../../types";
import type { UserProfileSummaryDTO } from "../../types/dtos";
import { getFullName } from "../../utils/personName";
import { Avatar, Modal, ModalBody } from "../ui";

interface ChooseNewMessageProps {
  loggedInUser: UserProfileDTO;
  rooms: ChatRoomDTO[];
  onClose: () => void;
  onOpenRoom: (roomId: number) => void;
}

const SEARCH_DEBOUNCE_MS = 250;

export const ChooseNewMessage = ({ loggedInUser, rooms, onClose, onOpenRoom }: ChooseNewMessageProps) => {
  const createChatRoom = useCreateChatRoom();
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedTerm = useDebouncedValue(searchTerm, SEARCH_DEBOUNCE_MS);
  const { data: matches, isFetching } = useUserSearch(debouncedTerm);

  const isSearchActive = searchTerm.trim().length >= MIN_USER_SEARCH_LENGTH;
  const people: UserProfileSummaryDTO[] = isSearchActive
    ? (matches ?? []).filter((person) => person.id !== loggedInUser.id)
    : rooms.flatMap((room) => {
        const other = room.userOneId === loggedInUser.id ? room.userTwo : room.userOne;
        return other ? [{ id: other.id, firstName: other.firstName, lastName: other.lastName }] : [];
      });

  const openConversationWith = async (person: UserProfileSummaryDTO) => {
    const existing = rooms.find(
      (room) =>
        (room.userOneId === loggedInUser.id && room.userTwoId === person.id) ||
        (room.userTwoId === loggedInUser.id && room.userOneId === person.id)
    );
    if (existing) {
      onOpenRoom(existing.id);
      return;
    }
    try {
      const created = await createChatRoom.mutateAsync({ userOneId: loggedInUser.id, userTwoId: person.id });
      onOpenRoom(created.id);
    } catch {
      toast.error("Couldn't start the conversation. Please try again.");
    }
  };

  const emptyMessage = isSearchActive
    ? isFetching
      ? "Searching..."
      : "No one matches that name."
    : `Type at least ${MIN_USER_SEARCH_LENGTH} letters of a name to search.`;

  return (
    <Modal isOpen onClose={onClose} title="New message" size="sm">
      <ModalBody>
        <label className="relative mb-3 block">
          <span className="sr-only">Search people by name</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="search"
            autoFocus
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name"
            className="w-full rounded-lg border border-neutral-300 bg-surface py-2 pl-9 pr-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30"
          />
        </label>
        {!isSearchActive && people.length > 0 && <p className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral-500">Recent</p>}
        {people.length === 0 ? (
          <p className="py-8 text-center text-sm text-neutral-500">{emptyMessage}</p>
        ) : (
          <ul className="max-h-[50vh] divide-y divide-neutral-100 overflow-y-auto">
            {people.map((person) => (
              <li key={person.id}>
                <button
                  type="button"
                  disabled={createChatRoom.isPending}
                  onClick={() => void openConversationWith(person)}
                  className="flex w-full items-center gap-3 px-2 py-2.5 text-left hover:bg-neutral-50 disabled:opacity-60"
                >
                  <Avatar firstName={person.firstName} lastName={person.lastName} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-neutral-900">{getFullName(person)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </ModalBody>
    </Modal>
  );
};
