import { FormEvent, KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import { format, isToday, isYesterday } from "date-fns";
import { ArrowLeft, MessageSquare, Plus, Send, Trash2 } from "lucide-react";
import { useChatRooms } from "../../hooks/useChatRoom";
import { useCreateMessage, useDeleteMessageById, useRoomMessages } from "../../hooks/useMessages";
import { ChatRoomDTO, MessageDTO, UserProfileDTO } from "../../types";
import { Avatar, Button, Card, ConfirmDialog, EmptyState } from "../ui";
import { LoadingSpinner } from "../LoadingPage";
import { ChooseNewMessage } from "./ChooseNewMessage";

interface MessagesProps {
  loggedInUser: UserProfileDTO;
}

const otherPerson = (room: ChatRoomDTO, me: UserProfileDTO) => (room.userOneId === me.id ? room.userTwo : room.userOne);

const personName = (person?: UserProfileDTO) => `${person?.firstName ?? ""} ${person?.lastName ?? ""}`.trim() || "Unknown user";

const dayHeading = (date: Date) => (isToday(date) ? "Today" : isYesterday(date) ? "Yesterday" : format(date, "EEEE d MMMM"));

export const Messages = ({ loggedInUser }: MessagesProps) => {
  const { data: rooms, isLoading } = useChatRooms(loggedInUser.id);
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [showNewConversation, setShowNewConversation] = useState(false);

  const selectedRoom = rooms?.find((room) => room.id === selectedRoomId) ?? null;

  if (isLoading) return <LoadingSpinner label="Loading conversations..." />;

  return (
    <Card className="flex h-[calc(100vh-15rem)] min-h-[480px] overflow-hidden">
      <aside className={`${selectedRoom ? "hidden md:flex" : "flex"} w-full flex-col border-r border-neutral-200 md:w-80`}>
        <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3">
          <h2 className="font-semibold text-neutral-900">Conversations</h2>
          <Button size="sm" variant="ghost" onClick={() => setShowNewConversation(true)} aria-label="New conversation" title="New conversation">
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        {!rooms?.length ? (
          <div className="flex flex-1 items-center justify-center p-4">
            <EmptyState
              icon={MessageSquare}
              title="No conversations yet"
              description="Message a teammate or coach to get started."
              actionLabel="New message"
              onAction={() => setShowNewConversation(true)}
            />
          </div>
        ) : (
          <ul className="flex-1 overflow-y-auto p-2">
            {rooms.map((room) => {
              const person = otherPerson(room, loggedInUser);
              const isSelected = room.id === selectedRoomId;
              return (
                <li key={room.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedRoomId(room.id)}
                    aria-current={isSelected || undefined}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
                      isSelected ? "bg-primary-50 text-primary-800" : "text-neutral-800 hover:bg-neutral-50"
                    }`}
                  >
                    <Avatar firstName={person?.firstName} lastName={person?.lastName} size="sm" />
                    <span className="truncate font-medium">{personName(person)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </aside>

      <section className={`${selectedRoom ? "flex" : "hidden md:flex"} min-w-0 flex-1 flex-col`}>
        {selectedRoom ? (
          <Thread key={selectedRoom.id} room={selectedRoom} me={loggedInUser} onBack={() => setSelectedRoomId(null)} />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-neutral-500">
            <MessageSquare className="h-8 w-8 text-neutral-300" />
            <p className="text-sm">Pick a conversation to read it.</p>
          </div>
        )}
      </section>

      {showNewConversation && (
        <ChooseNewMessage
          loggedInUser={loggedInUser}
          rooms={rooms ?? []}
          onClose={() => setShowNewConversation(false)}
          onOpenRoom={(roomId) => {
            setSelectedRoomId(roomId);
            setShowNewConversation(false);
          }}
        />
      )}
    </Card>
  );
};

interface ThreadProps {
  room: ChatRoomDTO;
  me: UserProfileDTO;
  onBack: () => void;
}

const Thread = ({ room, me, onBack }: ThreadProps) => {
  const { data: messages, isLoading } = useRoomMessages(room.id);
  const sendMessage = useCreateMessage();
  const deleteMessage = useDeleteMessageById();
  const [draft, setDraft] = useState("");
  const [messageToDelete, setMessageToDelete] = useState<MessageDTO | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const person = otherPerson(room, me);

  const groupedByDay = useMemo(() => {
    const groups: { key: string; day: Date; items: MessageDTO[] }[] = [];
    const sorted = [...(messages ?? [])].sort((a, b) => new Date(a.sentAt).getTime() - new Date(b.sentAt).getTime());
    for (const message of sorted) {
      const sent = new Date(message.sentAt);
      const key = format(sent, "yyyy-MM-dd");
      const last = groups[groups.length - 1];
      if (last?.key === key) last.items.push(message);
      else groups.push({ key, day: sent, items: [message] });
    }
    return groups;
  }, [messages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages?.length]);

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    const content = draft.trim();
    if (!content || !person) return;
    try {
      await sendMessage.mutateAsync({
        chatRoomId: room.id,
        senderId: me.id,
        receiverId: person.id,
        content,
        sentAt: new Date().toISOString(),
      });
      setDraft("");
    } catch {
      toast.error("Message not sent. Please try again.");
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void submit();
    }
  };

  const confirmDelete = async () => {
    if (!messageToDelete) return;
    try {
      await deleteMessage.mutateAsync(messageToDelete.id);
    } catch {
      toast.error("Couldn't delete the message.");
    } finally {
      setMessageToDelete(null);
    }
  };

  return (
    <>
      <header className="flex items-center gap-3 border-b border-neutral-200 px-4 py-3">
        <button type="button" onClick={onBack} className="rounded-lg p-1 text-neutral-500 hover:bg-neutral-100 md:hidden" aria-label="Back to conversations">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <Avatar firstName={person?.firstName} lastName={person?.lastName} size="sm" />
        <h2 className="truncate font-semibold text-neutral-900">{personName(person)}</h2>
      </header>

      <div className="flex-1 space-y-6 overflow-y-auto px-4 py-4">
        {isLoading ? (
          <LoadingSpinner />
        ) : groupedByDay.length === 0 ? (
          <p className="py-10 text-center text-sm text-neutral-500">No messages yet. Say hello!</p>
        ) : (
          groupedByDay.map((group) => (
            <div key={group.key} className="space-y-2">
              <p className="text-center text-xs font-medium text-neutral-400">{dayHeading(group.day)}</p>
              {group.items.map((message) => {
                const isMine = message.senderId === me.id;
                return (
                  <div key={message.id} className={`group flex items-end gap-2 ${isMine ? "justify-end" : "justify-start"}`}>
                    {isMine && (
                      <button
                        type="button"
                        onClick={() => setMessageToDelete(message)}
                        className="rounded p-1 text-neutral-400 opacity-0 hover:text-danger-600 focus:opacity-100 group-hover:opacity-100"
                        aria-label="Delete message"
                        title="Delete message"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <div
                      className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm ${
                        isMine ? "rounded-br-sm bg-primary-600 text-white" : "rounded-bl-sm bg-neutral-100 text-neutral-900"
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">{message.content}</p>
                      <p className={`mt-1 text-right text-[11px] ${isMine ? "text-white/70" : "text-neutral-500"}`}>{format(new Date(message.sentAt), "p")}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={submit} className="flex items-end gap-2 border-t border-neutral-200 p-3">
        <label htmlFor={`draft-${room.id}`} className="sr-only">
          Message {personName(person)}
        </label>
        <textarea
          id={`draft-${room.id}`}
          rows={1}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={`Message ${person?.firstName ?? ""}...`}
          className="max-h-32 min-h-[42px] flex-1 resize-none rounded-lg border border-neutral-300 bg-surface px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30"
        />
        <Button type="submit" loading={sendMessage.isPending} disabled={!draft.trim()} aria-label="Send">
          <Send className="h-4 w-4" />
        </Button>
      </form>

      <ConfirmDialog
        isOpen={!!messageToDelete}
        onClose={() => setMessageToDelete(null)}
        onConfirm={() => void confirmDelete()}
        title="Delete message"
        message="Delete this message for everyone? This can't be undone."
        confirmText="Delete"
        isLoading={deleteMessage.isPending}
      />
    </>
  );
};
