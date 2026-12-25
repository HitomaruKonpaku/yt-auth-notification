/** The title and the channel of a watch page. Without a channel, the video is not public or not available. */
export interface WatchPageVideo {
  channel_id?: string;
  title?: string;
}

/**
 * Gets the channel of a video. A collaboration has a list of channels, and the first one counts.
 *
 * @param endpoint - the link of the video owner
 * @returns the channel ID, or undefined when there is no channel
 */
const getOwnerId = (endpoint: any): string | undefined => {
  const dialog = endpoint?.showDialogCommand?.panelLoadingStrategy?.inlineContent?.dialogViewModel;
  const firstItem = dialog?.customContent?.listViewModel?.listItems?.[0]?.listItemViewModel;
  return endpoint?.browseEndpoint?.browseId
    ?? firstItem?.title?.commandRuns?.[0]?.onTap?.innertubeCommand?.browseEndpoint?.browseId;
};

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
    channel_id: getOwnerId(secondary?.owner?.videoOwnerRenderer?.navigationEndpoint),
    title: primary?.title?.runs?.map((run: any) => run.text).join(''),
  };
};
