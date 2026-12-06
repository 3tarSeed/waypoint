// The privacy policy and terms of service that Google Play and Apple link to (gooddealahead.com/privacy, /terms).
// Keep these in step with what Waypoint actually does; the privacy policy was checked against the code on Dec 4 2026.
export const CONTACT = 'adam@goudatech.com';

const Mail = () => <a href={`mailto:${CONTACT}`}>{CONTACT}</a>;

export function Privacy() {
  return (
    <article className="card legal">
      <h1>Waypoint Privacy Policy</h1>
      <p className="muted">Effective December 4, 2026</p>
      <p>Waypoint helps people find discounts they qualify for. It is run by GoudaTech (&quot;we&quot;). This policy explains what information Waypoint uses, why, and the choices you have.</p>

      <h2>If you use Waypoint to find deals</h2>
      <p>You don&apos;t need an account. These details are saved only on your phone, and we never receive them as a profile of you:</p>
      <ul>
        <li>your ZIP code</li>
        <li>your age range</li>
        <li>the memberships you pick, such as AARP or AAA</li>
        <li>your distance and &quot;near me&quot; settings</li>
        <li>the deals you save with the heart</li>
      </ul>
      <p>To show nearby deals, the app sends your ZIP code, or your approximate location, to our server. It asks for nearby stores and offers and gets an answer back. We don&apos;t save that information with anything that identifies you.</p>

      <h2>Location</h2>
      <p>Waypoint asks for your location only when you tap &quot;Use my location&quot;, and uses it only while the app is open. Before sending it, the app rounds it to about half a mile, so we never receive your exact position. We don&apos;t store it or track where you go. You can turn location off at any time in your phone&apos;s settings and use a ZIP code instead.</p>

      <h2>Reports about deals</h2>
      <p>When you report whether a deal worked, the app creates a random ID for your phone. The ID isn&apos;t linked to your name, email or phone number. We store your report with that ID:</p>
      <ul>
        <li>the deal and the store</li>
        <li>whether the deal worked</li>
        <li>the reason, if it didn&apos;t</li>
        <li>the time</li>
      </ul>
      <p>Other shoppers see reports, such as &quot;2 people said this store didn&apos;t honor it&quot;, but never who made them. The random ID lets the app recognize your own reports, so you can undo one, and stops one phone from counting twice.</p>

      <h2>If you list a business</h2>
      <p>To list a discount, you sign in with your email address; we send a one-time code or link to it. We keep:</p>
      <ul>
        <li>your email address</li>
        <li>the listing details you enter: business name, phone, address, the offer, when and where it applies, and any photos you add</li>
      </ul>
      <p>When your listing is live, its details and photos are public in Waypoint and on gooddealahead.com, because that&apos;s their purpose. Your email address is never shown.</p>

      <h2>Services we use</h2>
      <p>We use a few companies to run Waypoint. They handle data only to provide their service to us:</p>
      <ul>
        <li><strong>Supabase</strong> stores our database, photos and business sign-ins.</li>
        <li><strong>Google Maps</strong> (on Android) and <strong>Apple Maps</strong> (on iPhone) draw the map. They receive the map area you&apos;re viewing and standard device information, under their own privacy policies.</li>
        <li><strong>Netlify</strong> hosts gooddealahead.com.</li>
      </ul>
      <p>Like most online services, these providers keep routine technical logs, such as IP addresses and request times, for a short period for security and troubleshooting.</p>

      <h2>What we don&apos;t do</h2>
      <p>We don&apos;t sell your information or share it for advertising. Waypoint has no ads. It doesn&apos;t track you across other apps or websites, and it doesn&apos;t use analytics tools.</p>

      <h2>Deleting your information</h2>
      <ul>
        <li><strong>Shoppers:</strong> deleting Waypoint from your phone removes your ZIP code, age range, memberships and saved deals. To delete your reports, email us and we&apos;ll remove them.</li>
        <li><strong>Businesses:</strong> you can delete your account and listings in the app (Waypoint for Businesses, then Delete my account) or at <a href="/delete-account">gooddealahead.com/delete-account</a>. Deleting removes your email address, listings and photos right away; copies in our backups are gone within 30 days.</li>
      </ul>
      <p>We keep shoppers&apos; reports until you ask us to delete them, or until we remove them as out of date.</p>

      <h2>Children</h2>
      <p>Waypoint is meant for adults. It isn&apos;t directed at children under 13, and we don&apos;t knowingly collect their information.</p>

      <h2>Changes</h2>
      <p>If we change this policy, we&apos;ll update the date above. We&apos;ll mention important changes in the app.</p>

      <h2>Contact</h2>
      <p>Questions or requests: <Mail /></p>
    </article>
  );
}

export function Terms() {
  return (
    <article className="card legal">
      <h1>Waypoint Terms of Service</h1>
      <p className="muted">Effective December 4, 2026</p>
      <p>These terms apply to the Waypoint app and gooddealahead.com, run by GoudaTech (&quot;we&quot;). By using Waypoint you agree to them.</p>

      <h2>What Waypoint is</h2>
      <p>Waypoint is a free directory of discounts offered by businesses, mostly for older customers. We don&apos;t sell anything, and we aren&apos;t part of any business listed.</p>

      <h2>Offers can change</h2>
      <p>Businesses set their own offers, and they can change or end them at any time. Store locations come from public data and may be out of date. Always ask the business before you pay. We aren&apos;t responsible if a business doesn&apos;t honor a deal, and we don&apos;t guarantee that any information in Waypoint is complete or current.</p>

      <h2>Reports from shoppers</h2>
      <p>Please report honestly whether a deal worked. Don&apos;t use reports to harm a business. We may remove reports that look false or automated.</p>

      <h2>If you list a business</h2>
      <ul>
        <li>You must be allowed to offer the discount for the business you list.</li>
        <li>Your listing must be accurate and lawful, and you must honor it as described.</li>
        <li>Only add photos you have the right to use. You let us show them in Waypoint and on gooddealahead.com while your listing is live.</li>
        <li>We may pause, block or remove a listing that breaks these terms or that shoppers report as wrong.</li>
        <li>You can delete your account and listings at any time, in the app or at <a href="/delete-account">gooddealahead.com/delete-account</a>.</li>
      </ul>

      <h2>Fair use</h2>
      <p>Don&apos;t misuse Waypoint: no attempts to break it, overload it, copy its data in bulk, or use it for anything unlawful.</p>

      <h2>No warranty and limits on liability</h2>
      <p>Waypoint is provided &quot;as is&quot;, without warranties of any kind. To the extent the law allows, GoudaTech isn&apos;t liable for any indirect or consequential loss, or for any loss arising from a business&apos;s offer, from using Waypoint, or from not being able to use it.</p>

      <h2>Changes and ending</h2>
      <p>We may change Waypoint or these terms. If we change the terms, we&apos;ll update the date above. We may stop offering Waypoint at any time.</p>

      <h2>Law</h2>
      <p>These terms are governed by the laws of the State of Maryland, USA.</p>

      <h2>Contact</h2>
      <p><Mail /></p>
    </article>
  );
}
