import { projects, type ProjectImage } from '../components/Projects/data';

// Plain answers to the questions buyers ask. Every fact here comes from
// DezignPool's quotation terms or its confirmed construction portfolio.
export interface Photo extends ProjectImage {
  caption: string;
}

export interface Guide {
  path: string;
  seoTitle: string;
  description: string;
  eyebrow: string;
  title: string;
  accent: string;
  intro: string;
  hero: Photo;
  heroFilm?: string;
  facts: { value: string; label: string }[];
  answers: { question: string; paragraphs: string[]; list?: string[]; photo?: Photo }[];
  clientFilms?: boolean;
  links: { label: string; to: string }[];
}

// A photograph from one of the finished homes on the Projects page.
const home = (projectId: string, file: string): Photo => {
  const project = projects.find(({ id }) => id === projectId);
  const image = project?.images.find(({ src }) => src.endsWith(`/${projectId}-${file}.webp`));
  if (!project || !image) throw new Error(`Unknown project photo: ${projectId} ${file}`);
  return { ...image, caption: `Interiors at ${project.title}` };
};

// Our own concept house from the homepage film, never presented as a finished project.
const conceptHouse: Photo = {
  src: '/videos/loops/concept-house.webp',
  preview: '/videos/loops/concept-house.webp',
  alt: 'Concept image of a modern two-storey house at dusk',
  width: 1920,
  height: 1080,
  caption: 'Concept house, computer image',
};

export const guides: Guide[] = [
  {
    path: '/services',
    seoTitle: 'Interior Design & Architecture Services | DezignPool',
    description: 'Explore DezignPool services for residential architecture, interior design, renovation, and end-to-end project execution in Bangalore.',
    eyebrow: 'Services · Bangalore',
    title: 'Everything your home needs,',
    accent: 'from one team.',
    intro: 'We plan, draw, make and install home interiors in Bangalore. If you own a plot, we design and build the house too.',
    hero: home('century-ethos', 'living-room'),
    facts: [
      { value: 'One team', label: 'From first drawing to handover' },
      { value: 'Room by room', label: 'Itemised quotation' },
      { value: '3D views', label: 'Of your own rooms, after booking' },
      { value: '12 months', label: 'Defect attention on houses we build' },
    ],
    answers: [
      {
        question: 'Complete home interiors',
        paragraphs: ['Living, dining, kitchen, bedrooms, study and pooja, planned together so the whole home feels like one place. We work on new flats, villas, independent houses and homes you already live in.'],
        photo: home('sun-and-sanctum', 'living-room'),
      },
      {
        question: 'Modular kitchens',
        paragraphs: ['Planned around how you cook, with a clear place for the hob, sink, fridge and everything you use daily. Cabinets are 16 mm plywood, with water-resistant BWP grade in wet areas.'],
        photo: home('kolte-patil', 'kitchen'),
      },
      {
        question: 'Wardrobes and storage',
        paragraphs: ['Hinged and sliding wardrobes, lofts, dressing units and mirrors, sized to your wall and to what you own.'],
        photo: home('kolte-patil', 'bedroom-wardrobe'),
      },
      {
        question: 'TV walls, ceilings and lighting',
        paragraphs: ['Wall panelling, TV and crockery units, false ceilings and room-by-room lighting, drawn as one design.'],
        photo: home('after-the-rain', 'formal-living-room'),
      },
      {
        question: 'Pooja rooms',
        paragraphs: ['Full pooja rooms and compact pooja units, with screens, soft light and storage for daily use.'],
        photo: home('sun-and-sanctum', 'pooja'),
      },
      {
        question: 'Children’s rooms and study corners',
        paragraphs: ['Beds, desks, storage and wall finishes that suit your child now and leave space to grow.'],
        photo: home('prestige-lakeridge', 'kids-bedroom'),
      },
      {
        question: 'House design and construction',
        paragraphs: ['Plans, elevations, approval drawings, structure, electrical and plumbing, then construction from the soil test to the last coat of paint. The same team can finish the interiors.'],
        photo: conceptHouse,
      },
    ],
    links: [
      { label: 'Interiors: cost, time and materials', to: '/interior-designers-bangalore' },
      { label: 'House construction: how it works', to: '/house-construction-bangalore' },
      { label: 'See the finished homes', to: '/projects' },
    ],
  },
  {
    path: '/about',
    seoTitle: 'About DezignPool | Bangalore Interior Design Studio',
    description: 'Meet the DezignPool team and learn how we approach architecture, interior design, and home execution in Bangalore.',
    eyebrow: 'About DezignPool · Bangalore',
    title: 'We design homes,',
    accent: 'then we make them real.',
    intro: 'DezignPool is an interior design and construction team based in Yelenahalli, South Bangalore. We stay with your home from the first drawing to handover.',
    hero: home('sun-and-sanctum', 'living-room'),
    facts: [
      { value: '5 homes', label: 'Finished, with photos and films here' },
      { value: '2 families', label: 'Tell their story on film' },
      { value: '7 days', label: 'Open daily, 10 am to 8 pm' },
      { value: 'South Bangalore', label: 'Office in Yelenahalli' },
    ],
    answers: [
      {
        question: 'Who do we work for?',
        paragraphs: ['Families in Bangalore who are moving into a new flat or villa, changing a home they live in, or building on their own plot.'],
        photo: home('century-ethos', 'dining-room'),
      },
      {
        question: 'How do we work?',
        paragraphs: ['You always know what comes next.'],
        list: [
          'You tell us about your home and send the floor plan',
          'We give you an itemised quotation, room by room',
          'After booking, we draw your rooms in 3D and settle the design with you',
          'You sign off, then we make and install',
          'We measure the finished work together before the final bill',
        ],
        photo: home('kolte-patil', 'home-office'),
      },
      {
        question: 'What do we care about?',
        paragraphs: [
          'Homes that work every day. Storage where you need it, light where you sit and work, and materials named in writing before you pay.',
          'Any cost change on a house we build needs your written approval first.',
        ],
        photo: home('after-the-rain', 'indoor-courtyard'),
      },
      {
        question: 'Where can you meet us?',
        paragraphs: ['No. 01, Goodu, Greenvalley Layout, Yelenahalli, Bangalore 560114. We are open every day from 10 am to 8 pm.'],
        photo: home('sun-and-sanctum', 'foyer'),
      },
    ],
    clientFilms: true,
    links: [
      { label: 'See what we do', to: '/services' },
      { label: 'See the finished homes', to: '/projects' },
    ],
  },
  {
    path: '/interior-designers-bangalore',
    seoTitle: 'Interior Designers in Bangalore for Flats and Villas | DezignPool',
    description: 'DezignPool designs and builds full home interiors in Bangalore. See what is included, typical quotation range, materials, timeline and finished homes.',
    eyebrow: 'Home interiors · Bangalore',
    title: 'Interior designers in Bangalore,',
    accent: 'for flats, villas and houses.',
    intro: 'DezignPool is an interior design and construction team based in Yelenahalli, South Bangalore. We design, make and install full home interiors, from the first drawing to handover.',
    hero: home('after-the-rain', 'formal-living-room'),
    facts: [
      { value: '₹6–33 lakh', label: 'Most recent home quotations, before GST' },
      { value: '10–30 days', label: 'To settle the design' },
      { value: 'About 45 days', label: 'To make and install, after sign-off, second payment and site ready' },
      { value: '5 homes', label: 'Finished, with photos and films here' },
    ],
    clientFilms: true,
    answers: [
      {
        question: 'What do you design and build?',
        paragraphs: ['Full homes or single rooms, in new apartments, villas, independent houses and homes you already live in.'],
        list: [
          'Modular kitchens planned around how you cook',
          'Hinged and sliding wardrobes, lofts and dressing units',
          'TV walls, wall panelling and crockery units',
          'Beds, headboards, study corners and children’s rooms',
          'Pooja rooms and compact pooja units',
          'False ceilings and room-by-room lighting',
        ],
        photo: home('century-ethos', 'kitchen'),
      },
      {
        question: 'How much do home interiors cost in Bangalore?',
        paragraphs: [
          'Most home interior quotations we prepared from October to December 2026 were between about ₹6 lakh and ₹33 lakh, before GST. Three 3BHK flats among them came to about ₹10.5 lakh, ₹11.2 lakh and ₹28.5 lakh.',
          'Size alone does not set the price. The amount of woodwork, the finish on the shutters and the ceiling work make most of the difference.',
        ],
        photo: home('kolte-patil', 'living-room'),
      },
      {
        question: 'What does the quotation show?',
        paragraphs: [
          'It is itemised room by room, so you can see what each unit costs. The design fee is 10% of the project value. It is adjusted into the booking advance and is not refundable. GST at 18% is extra.',
          'Appliances, tiling and civil or plumbing changes are not included unless they are listed. The final bill follows a joint measurement at your home.',
        ],
      },
      {
        question: 'How long does it take?',
        paragraphs: ['Settling the design usually takes 10 to 30 days. Making and installing the interiors takes about 45 days after you sign off the design, the second payment is made and the site is ready.'],
      },
      {
        question: 'Which materials do you use?',
        paragraphs: ['These are the makes we usually specify. Yours are named in your quotation.'],
        list: [
          'Cabinets: 16 mm Greenply plywood, water-resistant BWP grade in wet areas',
          'Laminates: Merino or Greenlam',
          'Hinges, channels and fittings: Hettich or Hafele',
          'Edge banding: Rehau',
        ],
        photo: home('sun-and-sanctum', 'kitchen'),
      },
      {
        question: 'Will I see my own rooms in 3D?',
        paragraphs: ['Yes. After booking we prepare 3D views of your own rooms, so you can settle the layout, colours and materials before production starts.'],
        photo: home('century-ethos', 'charcoal-bedroom'),
      },
      {
        question: 'Which Bangalore homes have you finished?',
        paragraphs: ['Our project pages show homes at Prestige Lakeridge, Century Ethos, Kolte Patil and Total Environment, and a private residence, with photographs of the finished rooms.'],
        photo: home('prestige-lakeridge', 'living-room'),
      },
    ],
    links: [
      { label: 'See the finished homes', to: '/projects' },
      { label: 'Estimate your interiors', to: '/interior-calculator' },
      { label: 'Building a house instead?', to: '/house-construction-bangalore' },
    ],
  },
  {
    path: '/house-construction-bangalore',
    seoTitle: 'House Construction in Bangalore, Design to Handover | DezignPool',
    description: 'One Bangalore team for house design, engineering, construction and interiors, with an itemised bill of quantities. See what is included and how pricing works.',
    eyebrow: 'House construction · Bangalore',
    title: 'House construction in Bangalore,',
    accent: 'from design to handover.',
    intro: 'If you own a plot, one DezignPool team can design the house, build it and finish the interiors. We work across Bangalore from our office in Yelenahalli, South Bangalore.',
    hero: conceptHouse,
    heroFilm: '/videos/loops/concept-house.mp4',
    facts: [
      { value: 'One team', label: 'Design, engineering, construction, interiors' },
      { value: '113 lines', label: 'In one recent 30 x 50 estimate' },
      { value: '2 cameras', label: 'On site, with engineer visits' },
      { value: '12 months', label: 'Defect attention after handover' },
    ],
    answers: [
      {
        question: 'What does one team cover?',
        paragraphs: ['Everything from the first plan to the finished rooms, under one name.'],
        list: [
          'Design: plans, elevations, approval drawings and working details',
          'Engineering: structure, electrical and plumbing, drawn before work starts',
          'Construction: from the soil test to the last coat of paint',
          'Interiors: room layouts, materials, woodwork and lighting',
        ],
        photo: home('century-ethos', 'staircase'),
      },
      {
        question: 'Do you give a detailed BOQ?',
        paragraphs: [
          'Yes. Our quotation is a bill of quantities. We count each item from the drawings and price every line. One recent estimate, for a house on a 30 x 50 plot, had 113 lines.',
          'Each line shows its quantity, rate and amount. Door and window openings are deducted from wall areas.',
        ],
      },
      {
        question: 'How is the price decided?',
        paragraphs: [
          'We price from the drawings, not from one flat rate per square foot. The design fee, site costs and GST at 18% are shown on their own lines before you sign.',
          'You usually pay some costs directly, and we list them first: plan approval fees, power and water deposits, borewell, rock excavation and appliances.',
        ],
      },
      {
        question: 'Can the cost change later?',
        paragraphs: ['Any change in cost needs your written approval. We measure the finished work together, and the final bill follows that measurement.'],
      },
      {
        question: 'What do you check on site?',
        paragraphs: ['Soil, concrete, steel, blocks and water are tested. Bathrooms, wet areas and the terrace get two waterproofing coats and a ponding test. Two site cameras and engineer visits keep the work in view.'],
      },
      {
        question: 'Which materials do you use?',
        paragraphs: ['These are the makes we usually specify, or equivalent. Yours are named in your estimate.'],
        list: [
          'Concrete: M25 and M30 ready-mix, with the grade set by the structural engineer',
          'Steel and cement: Fe 550D steel and PPC cement, JSW and UltraTech',
          'Waterproofing: Dr. Fixit',
          'Tiles and bathrooms: Kajaria, Somany and CERA',
          'Wiring and pipes: Finolex, GM, Prince and Supreme',
        ],
        photo: home('after-the-rain', 'galley-kitchen'),
      },
      {
        question: 'Do you plan for Vastu, sun and wind?',
        paragraphs: ['Yes. Our proposals explain why each room is placed where it is, including sunlight, breeze and Vastu.'],
        photo: home('after-the-rain', 'indoor-courtyard'),
      },
      {
        question: 'What happens after handover?',
        paragraphs: ['We attend to defects in our work for 12 months after handover.'],
      },
    ],
    links: [
      { label: 'Estimate a house', to: '/calculator' },
      { label: 'Interiors only?', to: '/interior-designers-bangalore' },
    ],
  },
];
