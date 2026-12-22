/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_VIDEO_SERVER_URL?: string;
  readonly VITE_AI_SERVICE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
