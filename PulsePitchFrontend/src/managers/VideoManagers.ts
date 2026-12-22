import axios, { AxiosResponse } from "axios";
import { VIDEO_UPLOAD_URL } from "../constants/videoServer";

export const postVideo = async (formData: FormData): Promise<AxiosResponse<{ message?: string }>> =>
  axios.post(VIDEO_UPLOAD_URL, formData);
