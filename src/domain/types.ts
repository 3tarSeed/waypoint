export type AgeBracket = '50-54' | '55-59' | '60-64' | '65+';
export type Membership = 'AARP' | 'AAA' | 'AMAC' | 'Costco' | 'Veteran' | 'Medicare';
export type Participation = 'all' | 'named' | 'unknown';
/** local: shops, restaurants, grocers · fun: museums, zoos, movies · services: phone, internet, eyewear, shipping. */
export type Category = 'local' | 'gas' | 'travel' | 'fun' | 'services';
export type StoreStatus = 'reported_working' | 'call_to_confirm' | 'disputed';
export type ReportReason = 'no_discount' | 'wrong_days' | 'store_closed' | 'other';

export interface Brand {
  id: string;
  name: string;
  /** Everyday words people search with ("movies" for a cinema chain). */
  keywords?: string[];
}

export interface Store {
  id: string;
  brandId: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  lat: number;
  lng: number;
  phone: string;
}

/** days: 0=Sun … 6=Sat. startMin/endMin: minutes from local midnight. firstOfMonth: only the first such day of the month. */
export interface Schedule {
  days: number[];
  firstOfMonth?: boolean;
  startMin?: number;
  endMin?: number;
}

export interface Offer {
  id: string;
  brandId: string;
  savings: string;
  minAge: number;
  memberships: Membership[];
  when: string;
  schedule: Schedule;
  limits: string;
  howToClaim: string;
  claimSteps: string[];
  participation: Participation;
  namedStoreIds?: string[];
  nationwide: boolean;
  /** A nationwide deal that moves to the chain's real stores as soon as its store list is loaded. */
  inStoreWhenListed?: boolean;
  category: Category;
  /** Shown only to people whose ZIP code is in one of these states (a museum, a state-only plan). */
  states?: string[];
  /** Where a store-less deal applies, instead of "Nationwide" ("Baltimore, MD", "Florida only"). */
  placeLabel?: string;
  /** The company gives no age: the shopper should ask (minAge is 0). */
  ageUnknown?: boolean;
  sourceUrl: string;
  sourceCheckedAt: string;
  askScript: string;
}

export interface Report {
  userId: string;
  offerId: string;
  storeId: string;
  outcome: 'worked' | 'didnt';
  reason?: ReportReason;
  at: string;
  trusted: boolean;
  /** The saved row's id, when it came from the shared store. */
  id?: string;
}
