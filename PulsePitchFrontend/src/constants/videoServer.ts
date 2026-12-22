const DEFAULT_VIDEO_SERVER_URL = "http://localhost:8000";

export const VIDEO_SERVER_URL = (import.meta.env.VITE_VIDEO_SERVER_URL || DEFAULT_VIDEO_SERVER_URL).replace(/\/+$/, "");

export const VIDEO_UPLOAD_URL = `${VIDEO_SERVER_URL}/upload_video`;

export const VIDEO_SOCKET_URL = `${VIDEO_SERVER_URL.replace(/^http/, "ws")}/ws/video`;
