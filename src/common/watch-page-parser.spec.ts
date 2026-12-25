import { parseWatchPage } from './watch-page-parser';

const createPage = (contents?: unknown[]) => ({
  contents: { twoColumnWatchNextResults: { results: { results: { contents } } } },
});

describe('parseWatchPage', () => {
  it('gives the channel and the title', () => {
    const page = createPage([
      { videoPrimaryInfoRenderer: { title: { runs: [{ text: 'First ' }, { text: 'second' }] } } },
      { videoSecondaryInfoRenderer: { owner: { videoOwnerRenderer: { navigationEndpoint: { browseEndpoint: { browseId: 'UC1' } } } } } },
    ]);
    expect(parseWatchPage(page)).toEqual({ channel_id: 'UC1', title: 'First second' });
  });

  it('gives the first channel of a video with more than one channel', () => {
    const makeItem = (browseId: string) => ({
      listItemViewModel: {
        title: { commandRuns: [{ onTap: { innertubeCommand: { browseEndpoint: { browseId } } } }] },
      },
    });
    const listViewModel = { listItems: [makeItem('UC1'), makeItem('UC2')] };
    const dialogViewModel = { customContent: { listViewModel } };
    const navigationEndpoint = { showDialogCommand: { panelLoadingStrategy: { inlineContent: { dialogViewModel } } } };
    const page = createPage([
      { videoPrimaryInfoRenderer: { title: { runs: [{ text: 'Cover' }] } } },
      { videoSecondaryInfoRenderer: { owner: { videoOwnerRenderer: { navigationEndpoint } } } },
    ]);
    expect(parseWatchPage(page)).toEqual({ channel_id: 'UC1', title: 'Cover' });
  });

  it.each([
    ['deleted', [{ itemSectionRenderer: { contents: [{ backgroundPromoRenderer: {} }] } }]],
    ['private', undefined],
  ])('gives no channel for a %s video', (_name, contents) => {
    expect(parseWatchPage(createPage(contents))).toEqual({});
  });

  it.each([undefined, {}, { contents: {} }])('gives undefined when it is not a watch page: %j', (page) => {
    expect(parseWatchPage(page)).toBeUndefined();
  });
});
