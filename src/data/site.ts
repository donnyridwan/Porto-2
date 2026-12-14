// All site copy in one place. Project case studies come from the CMS (content/projects.json + content/projects/).

export const SITE_URL = 'https://www.donnyridwan.my.id/';
export const NAME = 'Donny Ridwan';
export const FULL_NAME = 'Donny Ridwan Setiawan';
export const LOGO = 'Donny Rs';
export const EMAIL = 'halo@donnyridwan.my.id';

export const LINKS = {
  linkedin: 'https://www.linkedin.com/in/donnyrs/',
  upwork: 'https://www.upwork.com/freelancers/donnyrs',
  dribbble: 'https://dribbble.com/Donny_Ridwan',
  figma: 'https://www.figma.com/@donnyridwan',
  email: `mailto:${EMAIL}`,
};

export const NAV = [
  { label: 'Projects', href: 'projects.html' },
  { label: 'Services', href: 'services.html' },
  { label: 'About', href: 'about.html' },
  { label: 'Contact', href: 'contact.html' },
];

export const DESCRIPTION =
  'Donny Ridwan is a Design Engineer bridging UI/UX design and front-end code. He designs, prototypes and ships SaaS, fintech and e-commerce products that convert.';

/** Per page: <title>, meta description and the headline of the left panel. */
export const PAGES = {
  index: {
    title: 'Donny Ridwan | Design Engineer, UI/UX Design to Front-End',
    description: DESCRIPTION,
    headline: 'Design Engineer who designs and ships products that convert.',
  },
  projects: {
    title: 'Design Engineering Case Studies & Projects | Donny Ridwan',
    description:
      'Design engineering case studies by Donny Ridwan: SaaS UX redesign (+20% retention), fintech app (+30% downloads), e-commerce CRO (+25% conversion) and more.',
    headline: 'Design engineering work with measurable results.',
  },
  services: {
    title: 'Design Engineer Services: UI/UX, Design Systems & Web',
    description:
      'Design engineering services: UI/UX and product design, Figma design systems, conversion-focused websites built on WordPress and Shopify, CRO and accessibility.',
    headline: 'From Figma to production, without the gap.',
  },
  about: {
    title: 'About Donny Ridwan, Design Engineer from Indonesia',
    description:
      'Donny Ridwan is a Design Engineer with 4+ years of experience and a Computer Engineering degree, working remotely with teams in Asia, Australia and the Gulf.',
    headline: 'Design Engineer, from UI/UX to front-end.',
  },
  contact: {
    title: 'Hire a Design Engineer for Your Product | Donny Ridwan',
    description:
      'Need a Design Engineer to design and ship your product, website or design system? Get in touch with Donny Ridwan for remote UI/UX and front-end projects.',
    headline: "Let's design and ship your next product.",
  },
} as const;
export type PageKey = keyof typeof PAGES;

/** Hero intro in the left panel. Links: [text](url); an empty url shows the name without a link. */
export const INTRO = [
  "I'm Donny Ridwan, a design engineer from Indonesia. For 4+ years I've designed UI/UX and built the front-end for SaaS, fintech and e-commerce products, as a product designer at [Gandaria Studio]() and a Top Rated freelancer on [Upwork](https://www.upwork.com/freelancers/donnyrs) with 60+ contracts.",
  'Past teams include Tappifyd, Aksantara Digital and Tupai Tech. You can find my design resources and shots on [Dribbble](https://dribbble.com/Donny_Ridwan) and [Figma Community](https://www.figma.com/@donnyridwan), or reach me on [LinkedIn](https://www.linkedin.com/in/donnyrs/) or by [email](mailto:halo@donnyridwan.my.id).',
];

/** Section headers on the right: small label, heading, intro. */
export const SECTIONS = {
  projects: {
    label: 'Projects',
    title: 'Selected Work',
    intro: 'Design engineering case studies across SaaS, fintech, e-commerce and events: researched, prototyped, built and shipped with measurable results.',
  },
  teams: { label: 'Experience', title: "Teams I've Worked With" },
  process: {
    label: 'Process',
    title: 'How I Work',
    intro: 'Design engineering closes the gap between design and code. I find where users get stuck, prototype the fix, then turn it into reusable components and ship it, so what gets designed is what goes live.',
  },
  services: {
    label: 'Services',
    title: 'What I Offer',
    intro: 'Design engineering for SaaS, fintech and e-commerce teams, from UX research and UI design to design systems and production-ready websites.',
  },
  about: {
    label: 'About Me',
    title: 'Design Engineer: Where Design Meets Code.',
    intro: "I'm Donny Ridwan Setiawan, a Design Engineer from Indonesia with a Computer Engineering degree from Diponegoro University. I design interfaces, build the design systems behind them and ship them to production, working remotely with teams in Indonesia, the Philippines, Australia, Saudi Arabia and the UAE.",
  },
  experience: {
    label: 'Career',
    title: 'Work Experience',
    intro: '4+ years designing and shipping SaaS, fintech, e-commerce and B2B products across studio, freelance and international remote roles.',
  },
  highlights: {
    label: 'Highlights',
    title: 'Results & Recognition',
    intro: 'A few numbers I am proud of, from freelance work on Upwork to design shots that brought in international clients.',
  },
  contact: {
    label: 'Contact',
    title: 'Get In Touch',
    intro: "Looking for a Design Engineer to turn a design into a live product, or to fix a product that isn't converting? Drop me a line and tell me what you're building.",
  },
};

/** Teams I've Worked With: logo files in public/logos/ (exported from the Figma components "Logo / ..."). */
export const TEAMS = [
  { name: 'Gandaria Studio', logo: 'logos/gandaria-studio.png', key: 'gandaria' },
  { name: 'Upwork', logo: 'logos/upwork.svg', key: 'upwork' },
  { name: 'Tappifyd', logo: 'logos/tappifyd.svg', key: 'tappifyd' },
  { name: 'Aksantara Digital', logo: 'logos/aksantara-digital.png', key: 'aksantara' },
  { name: 'Tupai Tech', logo: 'logos/tupai-tech.svg', key: 'tupai' },
];

export const PROCESS = [
  { title: 'Find Where Users Drop Off', tag: 'UX & CRO Audit' },
  { title: 'Design & Prototype in Figma', tag: 'Design in Figma' },
  { title: 'Build, Systemize & Ship', tag: 'Launch' },
];

export const SERVICES = [
  {
    title: 'Website Design & Development',
    text: 'Responsive marketing sites and landing pages designed in Figma and built live on WordPress or Shopify with AI-assisted development.',
    thumbs: [
      { src: 'assets/FenY12yWVvztG3kq1R11z6M0zFI.avif', alt: 'Orange skateboard with green wheels on stairs' },
      { src: 'assets/DB0fHAmkgZhpM4s6eO0aIjHPC0.avif', alt: 'Shadows of leaves on a textured wall' },
    ],
  },
  {
    title: 'UI/UX & Product Design',
    text: 'User flows, wireframes, prototypes and high-fidelity UI for SaaS, B2B platforms and apps.',
    thumbs: [
      { src: 'assets/jEhdwMs7v8Af34Ckbt5KimY3QU.avif', alt: 'Modern building with black and white stripes against blue sky.' },
      { src: 'assets/cEGKMOBk2Fp6YotPF9h49ZYlc.avif', alt: 'Two brown horses with white faces stand close.' },
    ],
  },
  {
    title: 'Design Systems & Components',
    text: 'Reusable components, variants and tokens that keep the UI consistent and make design-to-code handoff faster.',
    thumbs: [
      { src: 'assets/DkP53hoGXn6lQpteF6bsZNs4w.avif', alt: 'Modern building with repeating balconies against a cloudy sky' },
      { src: 'assets/XIU1AztcaKAQjjAaNMq01U3Jo8.jpg', alt: 'Modern interior with yellow and green accents' },
    ],
  },
  {
    title: 'Conversion Rate Optimization',
    text: 'UX and CRO audits turned into clearer hierarchy, stronger CTAs and simpler navigation.',
    thumbs: [
      { src: 'assets/AXj1diSjYGCfjDK2LeQYs1OxjxI.avif', alt: '' },
      { src: 'assets/kskjDLPovYDHGX7tdVGCrkLHY.avif', alt: '' },
    ],
  },
  {
    title: 'SEO & Web Accessibility',
    text: 'SEO-aware, mobile-first layouts built to WCAG standards and checked with responsive QA.',
    thumbs: [
      { src: 'assets/bt1cBaHdqYNB0M8qSk5ag9KWnAs.avif', alt: 'Grand white mosque domes with golden spires at dawn' },
      { src: 'assets/kVadLc4mrlSFsjocQg9XLVXZM.avif', alt: 'Yellow dandelions and blue wildflowers bloom in a green field.' },
    ],
  },
];

export const ABOUT_IMAGE = { src: 'assets/VU60jWpaqvGEgb1WwvYYGfnUPM.avif', alt: 'Portrait of Donny Ridwan' };

// About: photo board of moments (replaces the video). Five photos, in board order:
// back-left, front-left, centre (on top), back-right, front-right. Photos are cropped to 4:3.
// title and date are optional: an empty caption keeps the white polaroid strip.
export const MOMENTS = {
  items: [
    { src: 'assets/moment-tree.webp', title: '', date: '', alt: 'Donny hanging from a tree branch in the forest' },
    { src: 'assets/moment-beach.webp', title: '', date: '', alt: 'Donny with friends on the beach at night' },
    { src: 'assets/moment-cat2.webp', title: '', date: '', alt: 'Donny holding a grey cat' },
    { src: 'assets/moment-helmet.webp', title: '', date: '', alt: 'Donny in a white full-face helmet' },
    { src: 'assets/moment-expo.webp', title: '', date: '', alt: 'Donny and classmates at the 2024 final project expo' },
  ],
};

export const EXPERIENCE = [
  {
    company: 'Gandaria Studio', role: 'Senior Product Designer (Part-time)', place: 'Semarang, Indonesia', dates: 'Feb 2024 – Present',
    points: [
      'Led an end-to-end UX redesign of a SaaS platform, lifting user retention by 20% and task completion by 15%.',
      "Raised an e-commerce platform's conversion rate by 25% through CRO-focused UX changes.",
      'Built a scalable Figma design system and shipped 5 WordPress/Shopify websites from Figma to launch.',
    ],
  },
  {
    company: 'Upwork', role: 'Freelance UI/UX & Website Designer', place: 'Remote', dates: 'May 2024 – Present',
    points: [
      'Top Rated with a 100% Job Success Score across 60+ contracts and 1,200+ hours.',
      'Designed conversion-focused landing pages and marketing websites for e-commerce and DTC brands.',
      'Ran UX and CRO audits, turning findings on hierarchy, messaging and CTAs into design fixes.',
    ],
  },
  {
    company: 'Tappifyd', role: 'UI/UX Designer (Part-time)', place: 'Jeddah, Saudi Arabia', dates: 'Dec 2024 – Jun 2026',
    points: [
      'Led product design of an event participant-tracking app for an F1-related event, later used during Hajj 2025.',
      'Designed a food-ordering app for the Middle East market, used by several restaurants in the UAE.',
      'Redesigned an MVP into a multi-sector B2B platform for hospitals, hotels and other industries.',
    ],
  },
  {
    company: 'Aksantara Digital', role: 'UI/UX Designer (Internship)', place: 'Semarang, Indonesia', dates: 'Oct 2023 – Mar 2024',
    points: [
      'Published a Dribbble shot that reached 20,000 impressions and 150 likes, drawing international inquiries.',
      'Designed mobile and web interfaces for 5+ client pitch decks.',
      'Designed UI/UX for a fashion marketplace with 100+ listings, improving product discovery.',
    ],
  },
  {
    company: 'Tupai Tech', role: 'UI Designer (Internship)', place: 'Surakarta, Indonesia', dates: 'Jul 2022 – Sep 2022',
    points: [
      'Redesigned an ERP dashboard website, driving +30% engagement, +25% inquiries and +15% conversions.',
      'Applied CRO and WCAG accessibility practices, improving UX by 25%.',
    ],
  },
];

export const EDUCATION = {
  company: 'Diponegoro University', role: 'Bachelor of Engineering, Computer Engineering', place: 'Semarang, Indonesia',
  dates: 'Aug 2020 – Apr 2024', tag: 'GPA 3.79 / 4.00',
};

/** Two columns: Upwork (head card on top, quote with stars below) and Dribbble (quote on top, head card below). */
export const HIGHLIGHTS = [
  {
    letter: 'U', name: 'Upwork', meta: 'Top Rated · 100% Job Success', stars: true, headFirst: true,
    quote: '60+ contracts and 1,200+ hours delivered across website design, landing pages, SaaS, e-commerce, mobile app and CRO projects.',
  },
  {
    letter: 'D', name: 'Dribbble', meta: 'Aksantara Digital', stars: false, headFirst: false,
    quote: 'A Dribbble shot that reached 20,000 impressions and 150 likes, bringing inbound inquiries from international clients.',
  },
];

export const FOOTER = {
  credit: { label: 'Template by Zain Malik', href: 'https://framer.com/@zain' },
  copyright: '© 2026 Donny Ridwan Setiawan. All rights reserved.',
};

export const PERSON_SCHEMA = {
  '@context': 'https://schema.org', '@type': 'Person', name: FULL_NAME, alternateName: LOGO,
  jobTitle: 'Design Engineer', description: DESCRIPTION, url: SITE_URL, email: `mailto:${EMAIL}`,
  sameAs: [LINKS.linkedin, LINKS.upwork, LINKS.dribbble, LINKS.figma],
  alumniOf: { '@type': 'CollegeOrUniversity', name: 'Diponegoro University' },
  knowsAbout: ['Design engineering', 'UI/UX design', 'Product design', 'Design systems', 'Figma', 'Prototyping',
    'Front-end development', 'Conversion rate optimization', 'WordPress', 'Shopify', 'Web accessibility'],
  address: { '@type': 'PostalAddress', addressCountry: 'ID' },
};

// Open Graph images, 1200x630 PNG (generated by tools/og-images.cjs from the headlines above)
// The CV behind the hero's "Download CV" button. Replace the PDF in public/cv to update it.
export const CV_FILE = 'cv/Donny-Ridwan-Setiawan-CV.pdf';

export const OG_IMAGE = 'og/index.png';
