// Public documents are explicit projections, never copies of owner documents.
export const PUBLIC_STUDIO_FIELDS = [
  'name',
  'standingText',
  'standingTitleAlign',
  'standingBodyAlign',
  'standingTitleSize',
  'standingBodySize',
  'standingTitleItalic',
  'standingBodyItalic',
  'standingLinkUrl',
  'standingLinkLabel',
  'standingLinkColour',
  'boardLayout',
  'logoData',
  'logoScale',
  'logoOffsetX',
  'logoOffsetY',
  'standingOnBoard',
  'standingTitle',
  'standingWhenText',
  'standingWhenSlots',
  'standingPrice',
  'standingPriceItems',
  'standingLayout',
  'standingColour',
  'standingPriceMode',
  'standingInkColour',
  'standingBackgroundColour',
  'standingScheduleStyle',
  'standingHeadingColour',
  'standingHeadingBold',
  'standingBodyBold',
  'standingCustomArt',
];

export const PUBLIC_ANNOUNCEMENT_FIELDS = [
  'title',
  'whenText',
  'whenSlots',
  'body',
  'titleAlign',
  'bodyAlign',
  'titleSize',
  'bodySize',
  'titleItalic',
  'bodyItalic',
  'linkUrl',
  'linkLabel',
  'linkColour',
  'price',
  'priceItems',
  'signupsUntil',
  'expiresAtMillis',
  'signupsEnabled',
  'askName',
  'buttonText',
  'declineText',
  'doneText',
  'layout',
  'colour',
  'priceMode',
  'inkColour',
  'backgroundColour',
  'scheduleStyle',
  'headingColour',
  'headingBold',
  'bodyBold',
  'customArt',
  'visibility',
];

export function publicProjection(path, data) {
  const parts = path.split('/');
  if (parts[0] !== 'studios') return null;
  let fields, destination;
  if (parts.length === 2) {
    fields = PUBLIC_STUDIO_FIELDS;
    destination = `${path}/public/board`;
  } else if (parts.length === 4 && parts[2] === 'announcements') {
    fields = PUBLIC_ANNOUNCEMENT_FIELDS;
    destination = `studios/${parts[1]}/publicAnnouncements/${parts[3]}`;
    if (!data || data.visibility !== 'live') return { path: destination, data: null };
  } else return null;
  return {
    path: destination,
    data: data
      ? Object.fromEntries(
          fields.filter((key) => data[key] !== undefined).map((key) => [key, data[key]])
        )
      : null,
  };
}
