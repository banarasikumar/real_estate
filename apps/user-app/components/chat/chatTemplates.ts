import type { Ionicons } from '@expo/vector-icons';

export interface ChatTemplateItem {
  id: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  accentBg: string;
  accentColor: string;
  keywords: readonly string[];
  message: string;
}

interface BuildChatTemplatesParams {
  isBuyer: boolean;
  propertyTitle?: string | null;
}

const formatListingRef = (title?: string | null): string => {
  const cleaned = (title || '').trim();
  if (!cleaned) return 'this property';
  if (cleaned.length <= 34) return cleaned;
  return `${cleaned.slice(0, 33).trimEnd()}…`;
};

/**
 * Role-aware, property-personalized quick templates for both Buyer & Owner/Advisor flows.
 */
export const buildChatTemplates = ({
  isBuyer,
  propertyTitle,
}: BuildChatTemplatesParams): ChatTemplateItem[] => {
  const listingRef = formatListingRef(propertyTitle);

  if (isBuyer) {
    return [
      {
        id: 'buyer-availability',
        label: 'Check Availability',
        icon: 'checkmark-circle-outline',
        accentBg: '#ecfdf5',
        accentColor: '#059669',
        keywords: ['available', 'availability', 'still', 'open', 'status', 'hello', 'hi'],
        message: `Hi! Is ${listingRef} still available? I would love to know the current status.`,
      },
      {
        id: 'buyer-visit',
        label: 'Schedule a Visit',
        icon: 'calendar-outline',
        accentBg: '#fff1f2',
        accentColor: '#e11d48',
        keywords: ['visit', 'tour', 'viewing', 'see', 'meet', 'schedule', 'tomorrow', 'weekend'],
        message: `Could we schedule a private viewing for ${listingRef} this week? Let me know your convenient timings.`,
      },
      {
        id: 'buyer-price',
        label: 'Price & Charges',
        icon: 'pricetag-outline',
        accentBg: '#fffbeb',
        accentColor: '#d97706',
        keywords: ['price', 'cost', 'budget', 'negotiable', 'offer', 'maintenance', 'charges', 'discount'],
        message: `Please share the final all-inclusive price, maintenance charges, and whether there is room for negotiation on ${listingRef}.`,
      },
      {
        id: 'buyer-floorplan',
        label: 'Floor Plan & RERA',
        icon: 'document-text-outline',
        accentBg: '#eff6ff',
        accentColor: '#2563eb',
        keywords: ['floor', 'plan', 'layout', 'pdf', 'rera', 'docs', 'documents', 'area', 'sqft', 'brochure'],
        message: `Could you share the floor plan PDF, carpet area details, and RERA registration info for ${listingRef}?`,
      },
      {
        id: 'buyer-location',
        label: 'Location & Parking',
        icon: 'location-outline',
        accentBg: '#f5f3ff',
        accentColor: '#7c3aed',
        keywords: ['location', 'address', 'map', 'pin', 'parking', 'amenities', 'direction'],
        message: `Could you share the exact locality pin and covered parking details for ${listingRef}?`,
      },
    ];
  }

  return [
    {
      id: 'owner-confirm',
      label: 'Confirm Available',
      icon: 'checkmark-circle-outline',
      accentBg: '#ecfdf5',
      accentColor: '#059669',
      keywords: ['yes', 'available', 'still', 'open', 'confirm', 'hello', 'hi'],
      message: `Yes, ${listingRef} is currently available! Happy to share details or arrange a private tour.`,
    },
    {
      id: 'owner-slots',
      label: 'Share Visit Slots',
      icon: 'calendar-outline',
      accentBg: '#fff1f2',
      accentColor: '#e11d48',
      keywords: ['visit', 'tour', 'slot', 'time', 'tomorrow', 'evening', 'morning', 'schedule'],
      message: `We have viewing slots open for ${listingRef} between 11 AM – 1 PM and 4 PM – 6 PM. Which works best for you?`,
    },
    {
      id: 'owner-docs',
      label: 'Floor Plan & Photos',
      icon: 'document-text-outline',
      accentBg: '#eff6ff',
      accentColor: '#2563eb',
      keywords: ['floor', 'plan', 'photo', 'brochure', 'video', 'pdf', 'share', 'layout'],
      message: `Sharing the floor plan, carpet area specifications, and latest walkthrough photos for ${listingRef} shortly.`,
    },
    {
      id: 'owner-pricing',
      label: 'Price Breakdown',
      icon: 'pricetag-outline',
      accentBg: '#fffbeb',
      accentColor: '#d97706',
      keywords: ['price', 'cost', 'quote', 'breakdown', 'maintenance', 'best', 'negotiable'],
      message: `Here is the detailed pricing and maintenance breakdown for ${listingRef}. Serious offers are welcome after viewing.`,
    },
    {
      id: 'owner-call',
      label: 'Quick Call / Tour',
      icon: 'call-outline',
      accentBg: '#f5f3ff',
      accentColor: '#7c3aed',
      keywords: ['call', 'phone', 'whatsapp', 'talk', 'connect', 'contact', 'discuss'],
      message: `Would you prefer a quick 5-minute call to discuss ${listingRef} and set up an on-site visit?`,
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
  if (q.length < 2) return [];

  const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
  if (tokens.length === 0) return [];

  const scored = templates
    .filter((tpl) => tpl.message.trim().toLowerCase() !== q)
    .map((tpl) => {
      let score = 0;
      const labelLower = tpl.label.toLowerCase();
      const msgLower = tpl.message.toLowerCase();

      for (const kw of tpl.keywords) {
        if (kw.includes(q) || q.includes(kw)) {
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

      if (labelLower.includes(q)) {
        score += 2;
      } else {
        for (const tok of tokens) {
          if (labelLower.includes(tok)) {
            score += 2;
            break;
          }
        }
      }

      if (msgLower.includes(q)) {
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
