/**
 * Each state's (and DC's) agency on aging: the backbone of the Help tab, shown wherever no local provider has been
 * checked yet. Names and websites from ADvancing States' "Compilation of State Aging Websites" (July 2026); Minnesota,
 * missing there, from the Minnesota Board on Aging's own site. Checked 2026-12-05. Re-check yearly: agencies move pages.
 */
export type Agency = { name: string; url: string; phone?: string; phoneLabel?: string };

export const AGING_AGENCIES_CHECKED = '2026-12-05';

/** The federal finder for local aging services: works for every ZIP code. */
export const ELDERCARE_LOCATOR = {
  name: 'Eldercare Locator', url: 'https://eldercare.acl.gov/', phone: '18006771116', phoneLabel: '1-800-677-1116',
  about: 'Free federal service that finds rides, meals and help at home near you.',
} as const;

export const AGING_AGENCIES: Record<string, Agency> = {
  AL: { name: 'Alabama Department of Senior Services', url: 'http://www.alabamaageline.gov/' },
  AK: { name: 'Alaska Division of Senior and Disability Services', url: 'http://dhss.alaska.gov/dsds/Pages/default.aspx' },
  AZ: { name: 'Arizona Department of Economic Security', url: 'https://des.az.gov/services/older-adults/healthy-living' },
  AR: { name: 'Arkansas Division of Aging, Adult, & Behavioral Health Services', url: 'https://humanservices.arkansas.gov/aboutdhs/daabhs/aging-and-adult-services/about-daas' },
  CA: { name: 'California Department of Aging', url: 'https://www.aging.ca.gov/' },
  CO: { name: 'Colorado State Unit on Aging', url: 'https://www.colorado.gov/pacific/cdhs/state-unit-aging' },
  CT: { name: 'Connecticut Department of Aging and Disability Services', url: 'https://portal.ct.gov/AgingAndDisability' },
  DE: { name: 'Delaware Division of Services for Aging and Adults with Physical Disabilities', url: 'https://dhss.delaware.gov/dsaapd/' },
  DC: { name: 'DC Department of Aging and Community Living', url: 'https://dcoa.dc.gov/' },
  FL: { name: 'Florida Department of Elder Affairs', url: 'http://elderaffairs.state.fl.us/' },
  GA: { name: 'Georgia Division of Aging Services', url: 'https://aging.georgia.gov/' },
  HI: { name: 'Hawaii Executive Office on Aging', url: 'https://health.hawaii.gov/eoa/' },
  ID: { name: 'Idaho Commission on Aging', url: 'https://aging.idaho.gov/' },
  IL: { name: 'Illinois Department on Aging', url: 'https://www2.illinois.gov/aging/Pages/default.aspx' },
  IN: { name: 'Indiana Division of Aging', url: 'https://www.in.gov/fssa/2329.htm' },
  IA: { name: 'Iowa Department of Aging', url: 'https://www.iowaaging.gov/' },
  KS: { name: 'Kansas Department for Aging and Disability Services', url: 'https://www.kdads.ks.gov/' },
  KY: { name: 'Kentucky Department for Aging and Independent Living', url: 'https://chfs.ky.gov/agencies/dail/Pages/default.aspx' },
  LA: { name: "Louisiana Governor's Office of Elderly Affairs", url: 'http://goea.louisiana.gov/' },
  ME: { name: 'Maine Office of Aging and Disability Services', url: 'https://www.maine.gov/dhhs/oads/' },
  MD: { name: 'Maryland Department of Aging', url: 'https://aging.maryland.gov/pages/default.aspx' },
  MA: { name: 'Massachusetts Executive Office of Elder Affairs', url: 'https://www.mass.gov/orgs/executive-office-of-elder-affairs' },
  MI: { name: 'Michigan Aging & Adult Services Agency', url: 'https://www.michigan.gov/osa/' },
  MN: { name: 'Minnesota Board on Aging', url: 'https://mn.gov/board-on-aging/', phone: '18003332433', phoneLabel: '1-800-333-2433' },
  MS: { name: 'Mississippi Division of Aging and Adult Services', url: 'https://www.mdhs.ms.gov/adults-seniors/services-forseniors/' },
  MO: { name: 'Missouri Division of Senior & Disability Services', url: 'https://health.mo.gov/seniors/' },
  MT: { name: 'Montana Office on Aging', url: 'https://dphhs.mt.gov/sltc/aging' },
  NE: { name: 'Nebraska State Unit on Aging', url: 'http://dhhs.ne.gov/Pages/Aging.aspx' },
  NV: { name: 'Nevada Aging and Disability Services Division', url: 'http://adsd.nv.gov/' },
  NH: { name: 'New Hampshire Bureau of Elderly and Adult Services', url: 'https://www.dhhs.nh.gov/dcbcs/beas/' },
  NJ: { name: 'New Jersey Division of Aging Services', url: 'https://www.state.nj.us/humanservices/doas/home/' },
  NM: { name: 'New Mexico Aging and Long-Term Services Department', url: 'http://www.nmaging.state.nm.us/' },
  NY: { name: 'New York Office for the Aging', url: 'https://www.aging.ny.gov/' },
  NC: { name: 'North Carolina Division of Aging and Adult Services', url: 'https://www.ncdhhs.gov/divisions/daas' },
  ND: { name: 'North Dakota Aging Services Division', url: 'https://www.nd.gov/dhs/services/adultsaging/' },
  OH: { name: 'Ohio Department of Aging', url: 'https://aging.ohio.gov/' },
  OK: { name: 'Oklahoma Aging Services Division', url: 'http://www.okdhs.org/services/aging/Pages/AgingServicesMain.aspx' },
  OR: { name: 'Oregon Aging and People with Disabilities Program', url: 'https://www.oregon.gov/DHS/SENIORSDISABILITIES/SPPD/Pages/index.aspx' },
  PA: { name: 'Pennsylvania Department of Aging', url: 'https://www.aging.pa.gov/Pages/default.aspx' },
  RI: { name: 'Rhode Island Office of Healthy Aging', url: 'http://www.oha.ri.gov/' },
  SC: { name: 'South Carolina Department on Aging', url: 'https://aging.sc.gov/' },
  SD: { name: 'South Dakota Division of Long Term Services and Supports', url: 'https://dhs.sd.gov/LTSS/default.aspx' },
  TN: { name: 'Tennessee Commission on Aging and Disability', url: 'https://www.tn.gov/aging.html' },
  TX: { name: 'Texas Health and Human Services Commission', url: 'https://hhs.texas.gov/services/aging' },
  UT: { name: 'Utah Division of Aging and Adult Services', url: 'https://daas.utah.gov/seniors/' },
  VT: { name: 'Vermont Department of Disabilities, Aging and Independent Living', url: 'https://dail.vermont.gov/' },
  VA: { name: 'Virginia Office for Aging Services', url: 'https://www.vda.virginia.gov/' },
  WA: { name: 'Washington State Unit on Aging', url: 'https://www.dshs.wa.gov/altsa' },
  WV: { name: 'West Virginia Bureau of Senior Services', url: 'http://www.wvseniorservices.gov/' },
  WI: { name: 'Wisconsin Bureau on Aging and Disability Resources', url: 'https://www.dhs.wisconsin.gov/aging/index.htm' },
  WY: { name: 'Wyoming Aging Division', url: 'https://health.wyo.gov/aging/' },
};
