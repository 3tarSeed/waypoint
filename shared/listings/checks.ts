import { servesZips, type CheckResult, type ListingInput } from './types';
import { MONTGOMERY_ZIPS } from './zips';

const PO_BOX = /\bp\.?\s*o\.?\s*box\b|\bpmb\b|private mail ?box/i;
const SCAM = /gift ?cards?|wire transfer|bitcoin|crypto|pay (up ?front|in advance)|medicare|social security/i;
const digits = (p: string) => p.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');

export function runAutoChecks(i: ListingInput): CheckResult[] {
  const phoneOk = /^[2-9]\d{2}[2-9]\d{6}$/.test(digits(i.phone));
  const poBox = PO_BOX.test(i.street);
  const zipKnown = /^\d{5}$/.test(i.zip) && i.zip in MONTGOMERY_ZIPS;
  const zipsOk = !servesZips(i.kind) || (i.servedZips.length >= 1 && i.servedZips.length <= 50);
  const text = [i.name, i.product, i.savings, i.when, i.howToClaim].join(' ');
  return [
    { check: 'phone', ok: phoneOk, message: phoneOk ? 'Phone number looks valid.' : 'Enter a 10-digit US phone number.' },
    {
      check: 'address',
      ok: !poBox && zipKnown,
      message: poBox ? 'Use a street address, not a P.O. box.' : zipKnown ? 'Address looks valid.' : 'This ZIP code is not in our service area yet.',
    },
    { check: 'zips', ok: zipsOk, message: zipsOk ? 'Service area looks valid.' : 'List between 1 and 50 ZIP codes you serve.' },
    {
      check: 'content',
      ok: !SCAM.test(text),
      message: SCAM.test(text) ? 'Remove payment or government wording (gift cards, wire transfers, Medicare, Social Security).' : 'Listing text looks fine.',
    },
  ];
}
