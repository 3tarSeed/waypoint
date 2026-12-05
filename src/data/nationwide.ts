import type { Catalog } from '../domain/catalog';
import type { Brand, Offer } from '../domain/types';

/**
 * Real company-wide deals for older customers, each checked against the company's own page on the date shown.
 * Re-check these regularly: companies change or end programs without notice. Deals that vary by location say so
 * and tell people to ask before they pay.
 *
 * In-store deals (nationwide: false) show at the chain's real stores within 10 miles of the shopper, loaded monthly
 * from All the Places. Michaels is company-wide until its store list loads (its collector has been failing upstream),
 * then moves to its real stores by itself (inStoreWhenListed).
 */
const CHECKED = '2026-12-02';
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

const brands: Brand[] = [
  { id: 'kohls', name: "Kohl's", keywords: ['clothing', 'clothes', 'shoes', 'department store', 'home goods'] },
  { id: 'ross', name: 'Ross Dress for Less', keywords: ['clothing', 'clothes', 'shoes', 'discount store', 'home goods'] },
  { id: 'michaels', name: 'Michaels', keywords: ['crafts', 'art supplies', 'hobby', 'framing'] },
  { id: 'dennys', name: "Denny's", keywords: ['restaurant', 'diner', 'breakfast', 'food', 'eat'] },
  { id: 'amc', name: 'AMC Theatres', keywords: ['movies', 'movie', 'cinema', 'theater', 'film'] },
  { id: 'amtrak', name: 'Amtrak', keywords: ['train', 'rail', 'travel'] },
  { id: 'nps', name: 'National Parks & federal lands', keywords: ['parks', 'park pass', 'travel', 'outdoors'] },
  { id: 'choice', name: 'Choice Hotels', keywords: ['hotel', 'motel', 'travel', 'lodging'] },
  { id: 'shell', name: 'Shell', keywords: ['gas', 'fuel', 'gas station', 'petrol'] },
];

const offers: Offer[] = [
  {
    id: 'kohls-wednesday', brandId: 'kohls', savings: '15% off on Wednesdays', minAge: 60, memberships: [],
    when: 'Wednesdays, in stores', schedule: { days: [3] },
    limits: 'In stores only. Limit one per customer. Dollar-off coupons and Kohl’s Cash are applied first.',
    howToClaim: 'Ask for the 60+ discount at the register.',
    claimSteps: ['Shop at a Kohl’s store on a Wednesday.', 'Ask for the 60+ discount at the register.', 'Have an ID ready in case they ask.'],
    participation: 'all', nationwide: false, category: 'local',
    sourceUrl: 'https://www.kohls.com/faq/article/101', sourceCheckedAt: CHECKED,
    askScript: 'Can I get the 15% Wednesday discount for customers 60 and older?',
  },
  {
    id: 'ross-tuesday', brandId: 'ross', savings: '10% off on Tuesdays', minAge: 55, memberships: [],
    when: 'Tuesdays, in stores', schedule: { days: [2] },
    limits: 'In stores only. The person who is 55 or older must be there.',
    howToClaim: 'Tell the cashier you’d like the 55+ Tuesday Discount.',
    claimSteps: ['Shop at a Ross store on a Tuesday.', 'Before you pay, tell the cashier you’d like the 55+ Tuesday Discount.', 'Have an ID with your birth date ready.'],
    participation: 'all', nationwide: false, category: 'local',
    sourceUrl: 'https://www.rossstores.com/contact-us/', sourceCheckedAt: CHECKED,
    askScript: 'Can I get the 55+ Tuesday Discount?',
  },
  {
    id: 'michaels-everyday', brandId: 'michaels', savings: '10% off your whole purchase, including sale items', minAge: 55, memberships: [],
    when: 'Every day, in stores and online', schedule: { days: EVERY_DAY },
    limits: 'US only. One discount per day. Some items are excluded. You need a free Michaels Rewards account.',
    howToClaim: 'Sign up for the discount in your Michaels Rewards account, or show an ID at the register.',
    claimSteps: ['Create a free Michaels Rewards account if you don’t have one.', 'Register for the 55+ discount in your account, or show an ID at the register.', 'Give your Rewards phone number at checkout.'],
    participation: 'all', nationwide: true, inStoreWhenListed: true, category: 'local',
    sourceUrl: 'https://www.michaels.com/senior-discount', sourceCheckedAt: CHECKED,
    askScript: 'Can you add the 55+ discount to my Michaels Rewards purchase?',
  },
  {
    id: 'dennys-55-menu', brandId: 'dennys', savings: '55+ menu: smaller meals at lower prices', minAge: 55, memberships: [],
    when: 'Every day', schedule: { days: EVERY_DAY },
    limits: 'Most Denny’s are run by local owners, so dishes and prices can differ by restaurant.',
    howToClaim: 'Ask your server for the 55+ menu.',
    claimSteps: ['When you sit down, ask your server for the 55+ menu.', 'Order from it as usual.'],
    participation: 'unknown', nationwide: false, category: 'local',
    sourceUrl: 'https://www.dennys.com/menu/55', sourceCheckedAt: CHECKED,
    askScript: 'Do you have the 55+ menu here?',
  },
  {
    id: 'amc-senior-ticket', brandId: 'amc', savings: 'Lower ticket price for ages 60+', minAge: 60, memberships: [],
    when: 'Every day', schedule: { days: EVERY_DAY },
    limits: 'The price depends on the theater, movie and showtime.',
    howToClaim: 'Choose the Senior ticket when you buy, online or at the box office.',
    claimSteps: ['Pick your showtime on the AMC website, app or at the box office.', 'Choose the Senior ticket type.', 'Have an ID ready at the theater.'],
    participation: 'unknown', nationwide: false, category: 'local',
    sourceUrl: 'https://www.amctheatres.com/faqs/movie-tickets', sourceCheckedAt: CHECKED,
    askScript: 'Do you have a ticket price for guests 60 and older?',
  },
  {
    id: 'amtrak-65', brandId: 'amtrak', savings: '10% off most train fares', minAge: 65, memberships: [],
    when: 'Most trains', schedule: { days: EVERY_DAY },
    limits: 'Most rail fares on most trains. Not valid on some connecting services. May not combine with other discounts.',
    howToClaim: 'Choose "Senior" as the passenger type when you book.',
    claimSteps: ['Book on Amtrak.com, the Amtrak app or by phone.', 'Choose "Senior" as the passenger type.', 'Bring an ID on the train.'],
    participation: 'all', nationwide: true, category: 'travel',
    sourceUrl: 'https://www.amtrak.com/deals-discounts/everyday-discounts/seniors-discount', sourceCheckedAt: CHECKED,
    askScript: '',
  },
  {
    id: 'nps-senior-pass', brandId: 'nps', savings: 'Lifetime pass for $80, or $20 a year', minAge: 62, memberships: [],
    when: 'Every day', schedule: { days: EVERY_DAY },
    limits: 'US citizens and permanent residents. Covers entrance and day-use fees at federal recreation sites, including national parks. Proof of age and residency required.',
    howToClaim: 'Buy the Senior Pass at a participating park, or online from the USGS store.',
    claimSteps: ['Bring an ID showing your age and residency.', 'Buy the Senior Pass at a park that charges an entrance fee, or order it online (a processing fee applies).', 'Show the pass and your ID at each visit.'],
    participation: 'all', nationwide: true, category: 'travel',
    sourceUrl: 'https://www.nps.gov/planyourvisit/senior-pass-changes.htm', sourceCheckedAt: CHECKED,
    askScript: '',
  },
  {
    id: 'choice-senior-rate', brandId: 'choice', savings: 'Up to 10% off hotel rooms', minAge: 60, memberships: [],
    when: 'When you book ahead', schedule: { days: EVERY_DAY },
    limits: 'Advance reservations. Also open to AARP members. Compare with the regular rate, which is sometimes lower.',
    howToClaim: 'Choose "Senior/AARP" from the special rate list when you book.',
    claimSteps: ['Search for your hotel on ChoiceHotels.com or call 800-424-6423.', 'Choose "Senior/AARP" from the special rate list.', 'Bring an ID to check-in.'],
    participation: 'all', nationwide: true, category: 'travel',
    sourceUrl: 'https://www.choicehotels.com/deals/senior-rates', sourceCheckedAt: CHECKED,
    askScript: '',
  },
  {
    id: 'shell-aarp', brandId: 'shell', savings: '5¢ off a gallon at Shell', minAge: 50, memberships: ['AARP'],
    when: 'Every fill-up, through March 9, 2028', schedule: { days: EVERY_DAY },
    limits: 'Up to 20 gallons per fill-up at participating Shell stations. New Fuel Rewards members also get a one-time bonus on their first fill-up. Paying $75 or more may need to be done inside.',
    howToClaim: 'Link your free Shell Fuel Rewards account to your AARP membership, then enter your Alt ID at the pump.',
    claimSteps: [
      'Join Shell Fuel Rewards for free (fuelrewards.com/aarp or the Shell app).',
      'Link your Fuel Rewards account to your AARP membership.',
      'Set a 4-digit PIN.',
      'At the pump, enter your Alt ID (your phone number plus the PIN) before you fill up.',
    ],
    participation: 'all', nationwide: true, category: 'gas',
    sourceUrl: 'https://www.aarp.org/membership/benefits/auto/shell/', sourceCheckedAt: '2026-12-05',
    askScript: '',
  },
  {
    id: 'shell-aaa', brandId: 'shell', savings: '5¢ off a gallon at Shell, often more', minAge: 0, memberships: ['AAA'],
    when: 'Every fill-up', schedule: { days: EVERY_DAY },
    limits: 'Up to 20 gallons per fill-up at participating Shell stations. AAA often runs bigger limited-time savings; amounts can differ by AAA club.',
    howToClaim: 'Link your free Shell Fuel Rewards account to your AAA membership, then enter your Alt ID at the pump.',
    claimSteps: [
      'Join Shell Fuel Rewards for free (the Shell app, or through AAA’s discounts page).',
      'Link your Fuel Rewards account to your AAA membership.',
      'At the pump, enter your Alt ID, or use your Fuel Rewards card, before you fill up.',
    ],
    participation: 'all', nationwide: true, category: 'gas',
    sourceUrl: 'https://www.acg.aaa.com/connect/blogs/6c/discounts/how-to-save-on-gas-with-aaa', sourceCheckedAt: '2026-12-05',
    askScript: '',
  },
];

/** The app's company catalog. Stores and ZIP centres come from Supabase for the shopper's own area. */
export const NATIONWIDE_CATALOG: Catalog = { brands, stores: [], offers, zipCentroids: {} };
