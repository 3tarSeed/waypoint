export const colors = {
  ivory: '#FAF7EF',
  card: '#FFFFFF',
  navy: '#142B3A',
  muted: '#3E5262',
  green: '#216347',
  greenDark: '#174A33',
  greenTint: '#E4EFE8',
  brass: '#AE7B36',
  border: '#E6DFCC',
  borderStrong: '#C9C0AA',
  sand: '#F1ECDD',
  warning: '#8A2C1D',
  warningTint: '#F8E7E2',
};

export const fonts = {
  body: 'AtkinsonHyperlegible_400Regular',
  bold: 'AtkinsonHyperlegible_700Bold',
  serif: 'SourceSerif4_600SemiBold',
};

/**
 * For every screen's ScrollView. Android doesn't clip a scroll view's content to its own edges by default, so
 * scrolled text showed through the see-through status bar above the safe area. iOS already clips.
 */
export const clipScroll = { overflow: 'hidden' } as const;

/** For every screen's content: on an iPad, keep it to a comfortable reading width, centered. Phones are narrower. */
export const readableWidth = { width: '100%', maxWidth: 720, alignSelf: 'center' } as const;
