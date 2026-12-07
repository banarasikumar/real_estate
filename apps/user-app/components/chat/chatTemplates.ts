import { stripWhatsAppFormatting } from '@repo/api';

export interface ChatTemplateItem {
  id: string;
  category: string;
  label: string;
  keywords: readonly string[];
  message: string;
}

interface BuildChatTemplatesParams {
  propertyTitle?: string | null;
  /** Retained for signature compatibility; `user-app` always renders Seeker templates. */
  isBuyer?: boolean;
}

const formatListingRef = (title?: string | null): string => {
  const cleaned = (title || '').replace(/\*/g, '').trim();
  if (!cleaned) return 'this property';
  const short = cleaned.length <= 34 ? cleaned : `${cleaned.slice(0, 33).trimEnd()}…`;
  return `*${short}*`;
};

/**
 * Property-personalized quick templates exclusively for Property Seekers (`apps/user-app`).
 * Owner/Advisor templates belong strictly in `apps/owner-app`.
 */
export const buildChatTemplates = ({
  propertyTitle,
}: BuildChatTemplatesParams): ChatTemplateItem[] => {
  const listingRef = formatListingRef(propertyTitle);

  return [
    {
      id: 'seeker-availability',
      category: 'AVAILABILITY',
      label: 'Check Availability',
      keywords: ['available', 'availability', 'still', 'open', 'status', 'hello', 'hi'],
      message: `Hi, is ${listingRef} still available? Would love to know the current status.`,
    },
    {
      id: 'seeker-visit',
      category: 'SITE VISIT',
      label: 'Schedule Visit',
      keywords: ['visit', 'tour', 'viewing', 'see', 'meet', 'schedule', 'tomorrow', 'weekend'],
      message: `Could we schedule a private visit for ${listingRef} this week? Please share suitable timings.`,
    },
    {
      id: 'seeker-price',
      category: 'PRICING',
      label: 'Price & Charges',
      keywords: ['price', 'cost', 'budget', 'negotiable', 'offer', 'maintenance', 'charges', 'discount'],
      message: `Please share the final all-inclusive price, monthly maintenance, and if it is negotiable for ${listingRef}.`,
    },
    {
      id: 'seeker-floorplan',
      category: 'FLOOR PLAN & RERA',
      label: 'Floor Plan & RERA',
      keywords: ['floor', 'plan', 'layout', 'pdf', 'rera', 'docs', 'documents', 'area', 'sqft', 'brochure'],
      message: `Could you share the floor plan PDF, carpet area details, and RERA registration info for ${listingRef}?`,
    },
    {
      id: 'seeker-location',
      category: 'LOCATION & PARKING',
      label: 'Location & Parking',
      keywords: ['location', 'address', 'map', 'pin', 'parking', 'amenities', 'direction'],
      message: `Could you share the exact locality pin and covered parking details for ${listingRef}?`,
    },
    {
      id: 'seeker-possession',
      category: 'POSSESSION & LOAN',
      label: 'Possession & Loan',
      keywords: ['possession', 'move', 'ready', 'handover', 'loan', 'bank', 'emi', 'approved'],
      message: `Is ${listingRef} ready to move in, and is it approved for major bank home loans?`,
    },
  ];
};

/**
 * Predictive in-memory template matcher triggered as the user types (2+ chars).
 */
export const matchChatTemplates = (
  query: string,
  templates: ChatTemplateItem[]
): ChatTemplateItem[] => {
  const q = query.trim().toLowerCase();
  if (q.length < 2 || q.length > 60 || query.includes('\n')) return [];

  const cleanQ = stripWhatsAppFormatting(q).trim().toLowerCase();
  const tokens = cleanQ.split(/\s+/).filter((t) => t.length >= 2);
  if (tokens.length === 0) return [];

  const scored = templates
    .filter((tpl) => stripWhatsAppFormatting(tpl.message).trim().toLowerCase() !== cleanQ)
    .map((tpl) => {
      let score = 0;
      const labelLower = tpl.label.toLowerCase();
      const catLower = tpl.category.toLowerCase();
      const msgLower = stripWhatsAppFormatting(tpl.message).toLowerCase();

      for (const kw of tpl.keywords) {
        if (kw.includes(cleanQ) || cleanQ.includes(kw)) {
          score += 3;
          continue;
        }
        for (const tok of tokens) {
          if (kw.startsWith(tok) || kw.includes(tok)) {
            score += 3;
            break;
          }
        }
      }

      if (labelLower.includes(cleanQ) || catLower.includes(cleanQ)) {
        score += 2;
      } else {
        for (const tok of tokens) {
          if (labelLower.includes(tok) || catLower.includes(tok)) {
            score += 2;
            break;
          }
        }
      }

      if (msgLower.includes(cleanQ)) {
        score += 1;
      } else {
        for (const tok of tokens) {
          if (tok.length >= 3 && msgLower.includes(tok)) {
            score += 1;
            break;
          }
        }
      }

      return { tpl, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, 3).map((item) => item.tpl);
};
