import { useMemo, useState } from "react";
import { toast } from "react-toastify";
import { Search } from "lucide-react";
import { useAllUserProfile } from "../../hooks/useUserProfile";
import { useCreateChatRoom } from "../../hooks/useChatRoom";
import { ChatRoomDTO, UserProfileDTO } from "../../types";
import { Avatar, Modal, ModalBody } from "../ui";
import { LoadingSpinner } from "../LoadingPage";

interface ChooseNewMessageProps {
  loggedInUser: UserProfileDTO;
  rooms: ChatRoomDTO[];
  onClose: () => void;
  onOpenRoom: (roomId: number) => void;
}

export const ChooseNewMessage = ({ loggedInUser, rooms, onClose, onOpenRoom }: ChooseNewMessageProps) => {
  const { data: contacts, isLoading } = useAllUserProfile();
  const createChatRoom = useCreateChatRoom();
  const [searchTerm, setSearchTerm] = useState("");

  const filteredContacts = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return (contacts ?? [])
      .filter((contact) => contact.id !== loggedInUser.id)
      .filter((contact) => `${contact.firstName} ${contact.lastName} ${contact.email ?? ""}`.toLowerCase().includes(term))
      .sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`));
  }, [contacts, loggedInUser.id, searchTerm]);

  const openConversationWith = async (contact: UserProfileDTO) => {
    const existing = rooms.find(
      (room) =>
        (room.userOneId === loggedInUser.id && room.userTwoId === contact.id) ||
        (room.userTwoId === loggedInUser.id && room.userOneId === contact.id)
    );
    if (existing) {
      onOpenRoom(existing.id);
      return;
    }
    try {
      const created = await createChatRoom.mutateAsync({ userOneId: loggedInUser.id, userTwoId: contact.id });
      onOpenRoom(created.id);
    } catch {
      toast.error("Couldn't start the conversation. Please try again.");
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="New message" size="sm">
      <ModalBody>
        <label className="relative mb-3 block">
          <span className="sr-only">Search people</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="search"
            autoFocus
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name or email"
            className="w-full rounded-lg border border-neutral-300 bg-surface py-2 pl-9 pr-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30"
          />
        </label>
        {isLoading ? (
          <LoadingSpinner />
        ) : filteredContacts.length === 0 ? (
          <p className="py-8 text-center text-sm text-neutral-500">No one matches that search.</p>
        ) : (
          <ul className="max-h-[50vh] divide-y divide-neutral-100 overflow-y-auto">
            {filteredContacts.map((contact) => (
              <li key={contact.id}>
                <button
                  type="button"
                  disabled={createChatRoom.isPending}
                  onClick={() => void openConversationWith(contact)}
                  className="flex w-full items-center gap-3 px-2 py-2.5 text-left hover:bg-neutral-50 disabled:opacity-60"
                >
                  <Avatar firstName={contact.firstName} lastName={contact.lastName} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-neutral-900">
                      {contact.firstName} {contact.lastName}
                    </span>
                    <span className="block truncate text-xs text-neutral-500">{contact.email}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </ModalBody>
    </Modal>
  );
};
