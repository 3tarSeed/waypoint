import { MAX_PHOTOS, servesZips, type ListingInput } from './types';

export function validateListing(i: ListingInput): string[] {
  const errors: string[] = [];
  const need: [keyof ListingInput, string][] = [
    ['name', 'Business name'], ['phone', 'Phone number'], ['street', 'Street address'], ['city', 'City'], ['state', 'State'],
    ['zip', 'ZIP code'], ['category', 'Category'], ['product', 'Product or service'], ['savings', 'Senior discount'],
    ['when', 'Days and times the discount applies'], ['howToClaim', 'How to claim it'],
  ];
  for (const [k, label] of need) if (!String(i[k] ?? '').trim()) errors.push(`${label} is required.`);
  if (!Number.isInteger(i.minAge) || i.minAge < 50 || i.minAge > 100) errors.push('Minimum age must be between 50 and 100.');
  if (servesZips(i.kind) && i.servedZips.length === 0) errors.push('Add at least one ZIP code you serve.');
  if ((i.photos ?? []).length > MAX_PHOTOS) errors.push(`You can add up to ${MAX_PHOTOS} photos.`);
  return errors;
}
