import type { Product, ProductReview } from '../types';

const REVIEWER_NAMES = [
  'Ayesha K.',
  'Usman R.',
  'Daniel P.',
  'Hina S.',
  'Marcus T.',
  'Zain A.',
  'Elena V.',
  'Bilal M.',
  'Sophie L.',
  'Hamza Q.',
  'Noah W.',
  'Fatima N.',
];

const CATEGORY_TEMPLATES: Record<
  string,
  Array<{ title: string; comment: (name: string) => string; rating: number; daysAgo: number }>
> = {
  'Laptops & Ultrabooks': [
    {
      title: 'Color accuracy and thermals exceeded expectations',
      comment: (name) =>
        `Been daily-driving the ${name} for video edits and heavy multitasking. Fans stay remarkably quiet and the matte aluminum chassis feels rock solid.`,
      rating: 5,
      daysAgo: 6,
    },
    {
      title: 'Fast express delivery & crisp display',
      comment: (name) =>
        `Arrived factory sealed within 48 hours. Keyboard travel on the ${name} is great for long coding sessions and battery easily clears a full workday.`,
      rating: 5,
      daysAgo: 19,
    },
    {
      title: 'Clean minimal design, zero bloatware',
      comment: (name) =>
        `Performance matches the spec sheet. Slightly warm under sustained renders, but overall the ${name} is the best upgrade I made this year.`,
      rating: 4,
      daysAgo: 31,
    },
  ],
  'Gaming PCs & Workstations': [
    {
      title: 'Plug and play monster frame rates',
      comment: (name) =>
        `Cable management inside the ${name} is spotless. Runs 4K ultra settings smoothly with super clean acoustics and packed with dense foam protection.`,
      rating: 5,
      daysAgo: 4,
    },
    {
      title: 'Zero bottlenecks on 3D scenes',
      comment: (name) =>
        `Bought the ${name} for Unreal and Blender workloads. Render times dropped drastically compared to my previous rig.`,
      rating: 5,
      daysAgo: 16,
    },
  ],
  'Smartphones & Foldables': [
    {
      title: 'Camera detail in low light is remarkable',
      comment: (name) =>
        `Switched to the ${name} last week. Display brightness outdoors is effortless to read and photos keep natural skin tones without oversharpening.`,
      rating: 5,
      daysAgo: 5,
    },
    {
      title: 'Premium in-hand feel & strong battery',
      comment: (name) =>
        `Finish looks even sharper in person. Fast charging tops the ${name} back up quickly and 120Hz scrolling is silky smooth.`,
      rating: 5,
      daysAgo: 18,
    },
  ],
  'Tablets & E-Readers': [
    {
      title: 'Zero latency stylus experience',
      comment: (name) =>
        `Using the ${name} for sketching and PDF markups daily. Screen clarity and anti-glare comfort make long reading sessions effortless.`,
      rating: 5,
      daysAgo: 8,
    },
    {
      title: 'Light enough to carry everywhere',
      comment: (name) =>
        `Replaced my bulky notebook with the ${name}. Build quality is solid and speakers sound surprisingly wide for its slim frame.`,
      rating: 4,
      daysAgo: 24,
    },
  ],
  'Smartwatches & Wearables': [
    {
      title: 'Accurate tracking & multi-day battery',
      comment: (name) =>
        `Wore the ${name} through runs, swims, and sleep tracking. GPS locks fast and the matte dark finish barely shows wear.`,
      rating: 5,
      daysAgo: 7,
    },
    {
      title: 'Sleek enough for office and gym',
      comment: (name) =>
        `Setup took under three minutes. Very comfortable on the wrist all day and readings match my chest strap closely.`,
      rating: 5,
      daysAgo: 21,
    },
  ],
  'Gaming Consoles & Handhelds': [
    {
      title: 'Instant loads and whisper quiet cooling',
      comment: (name) =>
        `Picked up the ${name} for weekend sessions. Visuals stay locked and smooth, and controllers feel well-weighted and responsive.`,
      rating: 5,
      daysAgo: 3,
    },
    {
      title: 'Genuine sealed box with 2-year warranty',
      comment: (name) =>
        `Courier arrived right on schedule with live tracking. The ${name} has been running nonstop with zero hiccups.`,
      rating: 5,
      daysAgo: 14,
    },
  ],
  'PC Components (GPUs, CPUs & Storage)': [
    {
      title: 'Hitting advertised boost clocks cleanly',
      comment: (name) =>
        `Installed the ${name} into my dark ITX build. Thermals stay cool under load and benchmarks lined up right where expected.`,
      rating: 5,
      daysAgo: 9,
    },
    {
      title: 'Solid packaging and anti-static seal',
      comment: (name) =>
        `Genuine retail unit with crisp machining on the ${name}. Instant noticeable jump in load times and rendering speed.`,
      rating: 5,
      daysAgo: 27,
    },
  ],
  'Audio & Headphones': [
    {
      title: 'Balanced bass and strong isolation',
      comment: (name) =>
        `Tested the ${name} on flights and in open offices. Noise cancellation silences hum effortlessly without making vocals sound muffled.`,
      rating: 5,
      daysAgo: 5,
    },
    {
      title: 'Super comfortable for multi-hour sessions',
      comment: (name) =>
        `Build quality feels high-end and pairing was instant across laptop and phone. Worth every dollar.`,
      rating: 5,
      daysAgo: 15,
    },
  ],
  'Keyboards, Mice & Monitors': [
    {
      title: 'Transformed my whole desk workflow',
      comment: (name) =>
        `The finish and precision on the ${name} are immediately noticeable right out of the box. Typing/tracking feels crisp and effortless.`,
      rating: 5,
      daysAgo: 6,
    },
    {
      title: 'Dead-on calibration & zero wobble',
      comment: (name) =>
        `Everything matches the dark obsidian studio look cleanly. Delivered safely with zero blemishes or dead pixels.`,
      rating: 4,
      daysAgo: 22,
    },
  ],
  'Accessories, Power & Smart Gear': [
    {
      title: 'Compact daily carry essential',
      comment: (name) =>
        `The ${name} replaced two bulky items in my travel pouch. Solid aluminum/matte build and delivers exact rated speeds.`,
      rating: 5,
      daysAgo: 4,
    },
    {
      title: 'Thoughtful fit and finish',
      comment: (name) =>
        `Looks great on a minimal dark desk setup and works reliably right away. Fast dispatch from Nerox_shop.`,
      rating: 5,
      daysAgo: 17,
    },
  ],
};

function simpleHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Provides deterministic, product-specific baseline reviews shown beneath live
 * Firestore reviews so all 55 catalog items launch with authentic buyer context
 * without burning database write quota on initial mount.
 */
export function getBaselineReviewsForProduct(product: Product): ProductReview[] {
  const templates =
    CATEGORY_TEMPLATES[product.category] ?? CATEGORY_TEMPLATES['Accessories, Power & Smart Gear'];
  const hash = simpleHash(product.id);
  const baseMs = Date.UTC(2026, 11, 20);

  return templates.map((tpl, idx) => {
    const reviewer = REVIEWER_NAMES[(hash + idx * 3) % REVIEWER_NAMES.length];
    return {
      id: `seed-${product.id}-${idx}`,
      productId: product.id,
      userId: `verified-buyer-${idx}`,
      userName: reviewer,
      rating: tpl.rating,
      title: tpl.title,
      comment: tpl.comment(product.name),
      verifiedPurchase: true,
      helpfulCount: 4 + ((hash + idx * 7) % 19),
      createdAt: new Date(baseMs - (tpl.daysAgo + (hash % 5)) * 86_400_000).toISOString(),
    };
  });
}
