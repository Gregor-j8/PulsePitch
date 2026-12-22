import { ChangeEvent, DragEvent, useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, FileVideo, Loader2, Pause, Play, Square, Upload, Video } from "lucide-react";
import { useVideo } from "../../hooks/useVideo";
import { VIDEO_SERVER_URL, VIDEO_SOCKET_URL } from "../../constants/videoServer";
import { Button, Card, PageHeader } from "../ui";

type AnalysisStatus = "idle" | "uploading" | "connecting" | "streaming" | "finished" | "stopped" | "error";

const SERVER_ERROR_PREFIX = "Error:";
const BYTES_PER_MB = 1024 * 1024;

const STATUS_TEXT: Record<AnalysisStatus, string> = {
  idle: "Choose a match clip to analyse.",
  uploading: "Uploading video...",
  connecting: "Starting analysis. The first frame can take a few seconds while the model loads.",
  streaming: "Analysing: players are tracked and coloured by team.",
  finished: "Analysis complete.",
  stopped: "Analysis stopped.",
  error: "",
};

export default function VideoUploader() {
  const uploadVideo = useVideo();
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<AnalysisStatus>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [frame, setFrame] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const isPausedRef = useRef(false);
  const socketRef = useRef<WebSocket | null>(null);
  const stoppedByUserRef = useRef(false);

  isPausedRef.current = isPaused;
  const isBusy = status === "uploading" || status === "connecting" || status === "streaming";

  useEffect(() => () => socketRef.current?.close(), []);

  const fail = (message: string) => {
    setErrorMessage(message);
    setStatus("error");
  };

  const chooseFile = (chosen: File | undefined) => {
    if (!chosen) return;
    const browserKnowsType = chosen.type !== "";
    if (browserKnowsType && !chosen.type.startsWith("video/")) {
      fail("That file isn't a video. Choose an .mp4, .mov or similar.");
      return;
    }
    setFile(chosen);
    setFrame(null);
    setErrorMessage("");
    setStatus("idle");
  };

  const openSocket = () => {
    socketRef.current?.close();
    stoppedByUserRef.current = false;
    let receivedFrame = false;
    const socket = new WebSocket(VIDEO_SOCKET_URL);
    socketRef.current = socket;
    setStatus("connecting");

    socket.onmessage = (event: MessageEvent<string>) => {
      if (event.data.startsWith(SERVER_ERROR_PREFIX)) {
        fail(event.data.slice(SERVER_ERROR_PREFIX.length).trim() || "The video server reported an error.");
        return;
      }
      receivedFrame = true;
      setStatus("streaming");
      if (!isPausedRef.current) setFrame(`data:image/jpeg;base64,${event.data}`);
    };
    socket.onerror = () => fail(`Lost connection to the video server at ${VIDEO_SERVER_URL}.`);
    socket.onclose = () => {
      socketRef.current = null;
      if (stoppedByUserRef.current) return;
      setStatus((current) => (current === "error" ? current : receivedFrame ? "finished" : "error"));
      if (!receivedFrame) setErrorMessage((current) => current || "The video server closed the connection before sending any frames.");
    };
  };

  const analyse = async () => {
    if (!file) return;
    setStatus("uploading");
    setErrorMessage("");
    setFrame(null);
    setIsPaused(false);
    const formData = new FormData();
    formData.append("file", file);
    try {
      await uploadVideo.mutateAsync(formData);
      openSocket();
    } catch {
      fail(`Couldn't upload the video. Is the video server running at ${VIDEO_SERVER_URL}?`);
    }
  };

  const stop = () => {
    stoppedByUserRef.current = true;
    socketRef.current?.close();
    setStatus("stopped");
  };

  const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (!isBusy) chooseFile(e.dataTransfer.files[0]);
  };

  return (
    <>
      <PageHeader title="Video Analysis" subtitle="Upload match footage to track players and split them into teams" icon={Video} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="h-fit space-y-4 p-6">
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-10 text-center transition-colors ${
              isDragging ? "border-primary-500 bg-primary-50" : "border-neutral-300 hover:border-primary-400 hover:bg-neutral-50"
            } ${isBusy ? "pointer-events-none opacity-60" : ""}`}
          >
            <Upload className="h-8 w-8 text-neutral-400" />
            <span className="text-sm font-medium text-neutral-800">Drop a video here or click to browse</span>
            <span className="text-xs text-neutral-500">MP4, MOV and other common formats</span>
            <input
              type="file"
              accept="video/*"
              className="sr-only"
              disabled={isBusy}
              onChange={(e: ChangeEvent<HTMLInputElement>) => chooseFile(e.target.files?.[0])}
            />
          </label>

          {file && (
            <div className="flex items-center gap-3 rounded-lg bg-neutral-50 px-3 py-2">
              <FileVideo className="h-5 w-5 flex-shrink-0 text-neutral-500" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-neutral-900">{file.name}</p>
                <p className="text-xs text-neutral-500">{(file.size / BYTES_PER_MB).toFixed(1)} MB</p>
              </div>
            </div>
          )}

          {isBusy ? (
            <Button fullWidth variant="outline" onClick={stop} disabled={status === "uploading"}>
              <Square className="mr-2 h-4 w-4" />
              Stop analysis
            </Button>
          ) : (
            <Button fullWidth onClick={() => void analyse()} disabled={!file}>
              <Play className="mr-2 h-4 w-4" />
              {status === "finished" || status === "stopped" ? "Analyse again" : "Analyse video"}
            </Button>
          )}

          <StatusLine status={status} errorMessage={errorMessage} />
        </Card>

        <Card className="overflow-hidden xl:col-span-2">
          <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3">
            <h2 className="font-semibold text-neutral-900">Live analysis</h2>
            {frame && status === "streaming" && (
              <Button size="sm" variant="ghost" onClick={() => setIsPaused((paused) => !paused)}>
                {isPaused ? <Play className="mr-2 h-4 w-4" /> : <Pause className="mr-2 h-4 w-4" />}
                {isPaused ? "Resume view" : "Pause view"}
              </Button>
            )}
          </div>
          <div className="flex aspect-video items-center justify-center bg-black">
            {frame ? (
              <img src={frame} alt="Analysed video frame" className="h-full w-full object-contain" />
            ) : status === "uploading" || status === "connecting" ? (
              <Loader2 className="h-8 w-8 animate-spin text-neutral-400" />
            ) : (
              <p className="px-6 text-center text-sm text-neutral-400">Annotated frames appear here once analysis starts.</p>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}

const StatusLine = ({ status, errorMessage }: { status: AnalysisStatus; errorMessage: string }) => {
  if (status === "error") {
    return (
      <p className="flex items-start gap-2 text-sm text-danger-600" role="alert">
        <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
        {errorMessage}
      </p>
    );
  }
  const icon =
    status === "finished" ? (
      <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary-600" />
    ) : status === "uploading" || status === "connecting" || status === "streaming" ? (
      <Loader2 className="mt-0.5 h-4 w-4 flex-shrink-0 animate-spin" />
    ) : null;
  return (
    <p className="flex items-start gap-2 text-sm text-neutral-600" aria-live="polite">
      {icon}
      {STATUS_TEXT[status]}
    </p>
  );
};
