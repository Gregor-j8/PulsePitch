import { useMutation } from "@tanstack/react-query";
import { AxiosResponse } from "axios";
import { postVideo } from "../managers/VideoManagers";

export const useVideo = () =>
  useMutation<AxiosResponse<{ message?: string }>, Error, FormData>({
    mutationFn: postVideo,
    mutationKey: ["video"],
  });
