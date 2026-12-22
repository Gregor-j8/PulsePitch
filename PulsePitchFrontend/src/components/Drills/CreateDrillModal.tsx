import { FormEvent, useState } from "react";
import { toast } from "react-toastify";
import { AxiosError } from "axios";
import { Button, Input, Modal, ModalBody, ModalFooter, Select, Textarea } from "../ui";
import { UpsertDrillDTO } from "../../types/drills";
import { useCreateDrill } from "../../hooks/useDrills";

interface CreateDrillModalProps {
  teamId: number;
  categories: string[];
  onClose: () => void;
}

export const CreateDrillModal = ({ teamId, categories, onClose }: CreateDrillModalProps) => {
  const createDrill = useCreateDrill();
  const [form, setForm] = useState({
    title: "",
    category: categories[0] ?? "",
    description: "",
    setup: "",
    coachingPoints: "",
    minPlayers: "4",
    maxPlayers: "",
    durationMinutes: "15",
    equipment: "",
    videoUrl: "",
  });

  const update = (field: keyof typeof form) =>
    (e: { target: { value: string } }) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const drill: UpsertDrillDTO = {
      ...form,
      minPlayers: Number(form.minPlayers),
      maxPlayers: form.maxPlayers ? Number(form.maxPlayers) : null,
      durationMinutes: Number(form.durationMinutes),
      videoUrl: form.videoUrl.trim() || null,
      teamId,
    };

    createDrill.mutate(drill, {
      onSuccess: () => {
        toast.success("Drill added");
        onClose();
      },
      onError: (error) => {
        const status = (error as AxiosError).response?.status;
        const body = (error as AxiosError).response?.data;
        if (status === 403) toast.error("Only this team's coaches and managers can add drills.");
        else if (status === 400) toast.error(typeof body === "string" ? body : "Some fields are invalid.");
        else toast.error("Couldn't add the drill.");
      },
    });
  };

  return (
    <Modal isOpen onClose={onClose} title="Add team drill" size="lg">
      <form onSubmit={handleSubmit}>
        <ModalBody className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input label="Title" value={form.title} onChange={update("title")} required maxLength={120} />
          <Select
            label="Category"
            value={form.category}
            onChange={update("category")}
            options={categories.map((c) => ({ value: c, label: c }))}
          />
          <div className="md:col-span-2">
            <Textarea label="How it runs" value={form.description} onChange={update("description")} required rows={3} />
          </div>
          <div className="md:col-span-2">
            <Textarea label="Setup" value={form.setup} onChange={update("setup")} rows={2} />
          </div>
          <div className="md:col-span-2">
            <Textarea label="Coaching points" helperText="One per line" value={form.coachingPoints} onChange={update("coachingPoints")} rows={3} />
          </div>
          <Input label="Min players" type="number" min={1} max={50} value={form.minPlayers} onChange={update("minPlayers")} required />
          <Input label="Max players" type="number" min={1} max={50} value={form.maxPlayers} onChange={update("maxPlayers")} helperText="Leave empty for no limit" />
          <Input label="Minutes" type="number" min={1} max={180} value={form.durationMinutes} onChange={update("durationMinutes")} required />
          <Input label="Equipment" value={form.equipment} onChange={update("equipment")} />
          <div className="md:col-span-2">
            <Input label="Video link" type="url" placeholder="https://" value={form.videoUrl} onChange={update("videoUrl")} />
          </div>
        </ModalBody>
        <ModalFooter>
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={createDrill.isPending}>Add drill</Button>
        </ModalFooter>
      </form>
    </Modal>
  );
};
