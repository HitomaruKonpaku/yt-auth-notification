import type { VideoOverlay } from './video.interface';

export interface PostText {
  text?: string;
  runs?: {
    text: string;
    endpoint?: { metadata?: { url?: string } };
  }[];
}

export interface PostImage {
  image?: { url: string }[];
}

export interface PostPollChoice {
  text?: PostText;
  vote_ratio_if_not_selected?: number;
  vote_percentage_if_not_selected?: PostText;
}

export interface PostAttachment extends PostImage {
  type: string;
  images?: PostImage[];
  video_id?: string;
  title?: PostText;
  thumbnails?: { url: string }[];
  thumbnail_overlays?: VideoOverlay[];
  choices?: PostPollChoice[];
  total_votes?: PostText;
}

export interface Post {
  id: string;
  channel_id: string;
  created_at?: number;
  published_at?: number;
  type?: string;
  content?: PostText;
  attachment?: PostAttachment;
  channel?: { name?: string; thumbnail_url?: string };
}
