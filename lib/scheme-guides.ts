/**
 * Evergreen "how to apply" guides for the central schemes and rights that
 * community members ask about most. This copy used to be a static page at
 * /community/rtps; it now backs the Guides tab on /schemes and the cards on
 * the community home, so it lives in exactly one place. Staff-managed,
 * district-specific entries live in the Resource collection instead
 * (ResourceDirectory) — don't add those here.
 */
export interface SchemeGuide {
  id: string;
  /** English category label — translate with t() where rendered. */
  category: string;
  title: string;
  /** Short Hindi name shown under the title. */
  hi: string;
  /** One line for the cards on the community home. */
  summary: string;
  /** Fuller explanation on the Guides tab. */
  description: string;
  steps: string[];
  link: string;
  /** Scheme helpline, where one is published. */
  helpline?: string;
}

export const SCHEME_GUIDES: SchemeGuide[] = [
  {
    id: "rti",
    category: "Right to Information",
    title: "RTI Act, 2005",
    hi: "सूचना का अधिकार",
    summary: "Ask any government office for information — they must reply in 30 days.",
    description:
      "Every community has the right to request information from public authorities within 30 days. File online at rtionline.gov.in or submit a written application with ₹10 fee.",
    steps: ["Identify the public authority", "Draft your application clearly", "Pay ₹10 fee (BPL applicants exempt)", "Submit and track at rtionline.gov.in"],
    link: "https://rtionline.gov.in",
  },
  {
    id: "mgnrega",
    category: "Employment",
    title: "MGNREGA",
    hi: "मनरेगा",
    summary: "100 guaranteed days of paid rural work every year.",
    description:
      "Mahatma Gandhi National Rural Employment Guarantee Act guarantees 100 days of wage employment per year to rural households.",
    steps: ["Register at your local Gram Panchayat", "Get Job Card issued within 15 days", "Apply for work — must be provided within 15 days", "Wages deposited directly to bank account"],
    link: "https://nrega.nic.in",
  },
  {
    id: "pmay",
    category: "Housing",
    title: "PM Awas Yojana (PMAY)",
    hi: "पीएम आवास योजना",
    summary: "Apply for affordable government housing.",
    description:
      "Affordable housing for economically weaker sections (EWS), low-income groups (LIG), and middle-income groups (MIG) with interest subsidy.",
    steps: ["Check eligibility on pmaymis.gov.in", "Apply via Common Service Centre (CSC) or online", "Income verification and survey", "Subsidy credited to loan account"],
    link: "https://pmaymis.gov.in",
  },
  {
    id: "pmjay",
    category: "Health",
    title: "Ayushman Bharat (PMJAY)",
    hi: "आयुष्मान भारत",
    summary: "Free hospital care up to ₹5 lakh per family per year.",
    description:
      "Health insurance cover of ₹5 lakh per family per year for secondary and tertiary hospitalisation. Covers 10.74 crore families.",
    steps: ["Check eligibility at pmjay.gov.in", "Get Ayushman Card at CSC or hospital", "Visit any empanelled hospital", "Cashless treatment up to ₹5 lakh"],
    link: "https://pmjay.gov.in",
    helpline: "14555",
  },
  {
    id: "maandhan",
    category: "Pension",
    title: "PM Shram Yogi Maandhan",
    hi: "पीएम श्रम योगी मानधन",
    summary: "₹3,000 a month after 60 for unorganised workers.",
    description:
      "Monthly pension of ₹3000 after age 60 for unorganised workers. Contribution ranges from ₹55–₹200 per month depending on age of entry.",
    steps: ["Visit nearest CSC with Aadhar and savings account", "Enrol and start monthly contribution", "Contribution matched by Central Government", "Receive pension at 60"],
    link: "https://maandhan.in",
  },
  {
    id: "poshan",
    category: "Education",
    title: "PM Poshan Shakti Nirman",
    hi: "पीएम पोषण",
    summary: "Free mid-day meals in government schools, Classes 1–8.",
    description:
      "Free mid-day meals for students in Classes 1–8 in government schools. Over 11.8 crore children covered.",
    steps: ["Enrol child in government school", "Meals served on all working school days", "Nutritional standards set by government", "Complaints via helpline 1800-180-5500"],
    link: "https://pmposhan.education.gov.in",
    helpline: "1800-180-5500",
  },
];

const FEATURED_GUIDE_IDS = ["rti", "mgnrega", "pmay", "pmjay"] as const;

/** The four guides the community home surfaces, in display order. */
export function featuredGuides(): SchemeGuide[] {
  return FEATURED_GUIDE_IDS
    .map((id) => SCHEME_GUIDES.find((g) => g.id === id))
    .filter((g): g is SchemeGuide => Boolean(g));
}
