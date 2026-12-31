import { PlateCategory } from "../../../src/engine/constants";

export interface SiteHint {
  category: PlateCategory;
  creator?: string;
}

/**
 * 40 Curated Domain Hints mapping registrable domains to canonical categories and creator slugs.
 * Never overrides user choices.
 */
export const SITE_HINTS: Record<string, SiteHint> = {
  "github.com": { category: "archive", creator: "github" },
  "gitlab.com": { category: "archive", creator: "gitlab" },
  "stripe.com": { category: "invoice", creator: "stripe" },
  "chase.com": { category: "report", creator: "chase" },
  "bankofamerica.com": { category: "report", creator: "bank_of_america" },
  "wellsfargo.com": { category: "report", creator: "wells_fargo" },
  "fidelity.com": { category: "report", creator: "fidelity" },
  "vanguard.com": { category: "report", creator: "vanguard" },
  "schwab.com": { category: "report", creator: "schwab" },
  "paypal.com": { category: "invoice", creator: "paypal" },
  "booking.com": { category: "ticket", creator: "booking" },
  "expedia.com": { category: "ticket", creator: "expedia" },
  "airbnb.com": { category: "ticket", creator: "airbnb" },
  "amtrak.com": { category: "ticket", creator: "amtrak" },
  "delta.com": { category: "ticket", creator: "delta" },
  "united.com": { category: "ticket", creator: "united" },
  "southwest.com": { category: "ticket", creator: "southwest" },
  "spotify.com": { category: "audio", creator: "spotify" },
  "soundcloud.com": { category: "audio", creator: "soundcloud" },
  "youtube.com": { category: "video", creator: "youtube" },
  "vimeo.com": { category: "video", creator: "vimeo" },
  "unsplash.com": { category: "image", creator: "unsplash" },
  "pexels.com": { category: "image", creator: "pexels" },
  "shutterstock.com": { category: "image", creator: "shutterstock" },
  "irs.gov": { category: "document", creator: "irs" },
  "sec.gov": { category: "report", creator: "sec" },
  "usps.com": { category: "document", creator: "usps" },
  "docusign.net": { category: "document", creator: "docusign" },
  "dropbox.com": { category: "document", creator: "dropbox" },
  "notion.so": { category: "document", creator: "notion" },
  "slack.com": { category: "document", creator: "slack" },
  "figma.com": { category: "image", creator: "figma" },
  "canva.com": { category: "image", creator: "canva" },
  "quickbooks.intuit.com": { category: "invoice", creator: "quickbooks" },
  "xero.com": { category: "invoice", creator: "xero" },
  "freshbooks.com": { category: "invoice", creator: "freshbooks" },
  "ticketmaster.com": { category: "ticket", creator: "ticketmaster" },
  "eventbrite.com": { category: "ticket", creator: "eventbrite" },
  "stubhub.com": { category: "ticket", creator: "stubhub" },
  "coursera.org": { category: "document", creator: "coursera" }
};
