/** The title and the channel of a watch page. Without a channel, the video is not public or not available. */
export interface WatchPageVideo {
  channel_id?: string;
  title?: string;
}

/**
 * Reads the video from the raw `/next` response of YouTube.
 *
 * @param data - the raw response
 * @returns the video, or undefined when the response is not a watch page
 */
export const parseWatchPage = (data: any): WatchPageVideo | undefined => {
  const results = data?.contents?.twoColumnWatchNextResults?.results?.results;
  if (!results) {
    return undefined;
  }

  const contents: any[] = results.contents ?? [];
  const primary = contents.find((item) => item.videoPrimaryInfoRenderer)?.videoPrimaryInfoRenderer;
  const secondary = contents.find((item) => item.videoSecondaryInfoRenderer)?.videoSecondaryInfoRenderer;
  return {
    channel_id: secondary?.owner?.videoOwnerRenderer?.navigationEndpoint?.browseEndpoint?.browseId,
    title: primary?.title?.runs?.map((run: any) => run.text).join(''),
  };
};
