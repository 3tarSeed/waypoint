import type { ListingInput } from './types';

// Fictional sample businesses for the Montgomery County walkthrough.
export const SAMPLE_BAKERY: ListingInput = {
  name: 'Sample Bakery', phone: '(301) 555-0177', street: '45 Sample Rd', city: 'Potomac', state: 'MD', zip: '20854',
  kind: 'storefront', category: 'Food', product: 'Bread and pastries', savings: '10% off baked goods', minAge: 60,
  when: 'Every day', howToClaim: 'Ask for the 60+ discount at the counter.', servedZips: [],
};

export const SAMPLE_HANDYMAN: ListingInput = {
  name: 'Sample Handyman Service', phone: '(301) 555-0188', street: '12 Sample Ct', city: 'Rockville', state: 'MD', zip: '20850',
  kind: 'service_area', category: 'Home repair', product: 'Small home repairs', savings: '15% off labor', minAge: 62,
  when: 'Weekdays', howToClaim: 'Mention Waypoint when you book.', servedZips: ['20850', '20852', '20854', '20877'],
};
