import type { ApiClient } from "../hooks/useApi";
import type { SocialVideo } from "../components/social/types";

export type CreateSocialVideoPayload = {
  platform: string;
  aspect_ratio?: string;
  style?: string;
  tts_enabled?: boolean;
  stock_broll_enabled?: boolean;
};

export async function createSocialVideo(
  api: ApiClient,
  ideaId: string,
  payload: CreateSocialVideoPayload
): Promise<SocialVideo> {
  return api.post<SocialVideo>(`/social/ideas/${ideaId}/videos`, payload);
}

export async function listSocialVideos(api: ApiClient, ideaId: string): Promise<SocialVideo[]> {
  return api.get<SocialVideo[]>(`/social/ideas/${ideaId}/videos`);
}

export async function getSocialVideo(api: ApiClient, videoId: string): Promise<SocialVideo> {
  return api.get<SocialVideo>(`/social/videos/${videoId}`);
}

export async function retrySocialVideo(api: ApiClient, videoId: string): Promise<SocialVideo> {
  return api.post<SocialVideo>(`/social/videos/${videoId}/retry`);
}







