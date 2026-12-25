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

/** One saved version of the text or the attachment */
export interface PostHistory {
  key: string;
  created_at?: number;
  value?: PostText | PostAttachment | null;
}

export interface PostTextPart {
  value: string;
  added: boolean;
  removed: boolean;
}

export interface PostEdit {
  /** When the app saw the edit, not when the author made it */
  seen_at: number;
  text?: PostTextPart[];
  addedImages: string[];
  removedImages: string[];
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
  history?: PostHistory[];
}
