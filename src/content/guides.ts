// Plain answers to the questions buyers ask. Every fact here comes from
// DezignPool's quotation terms or its confirmed construction portfolio.
export interface Guide {
  path: string;
  seoTitle: string;
  description: string;
  eyebrow: string;
  title: string;
  accent: string;
  intro: string;
  answers: { question: string; paragraphs: string[]; list?: string[] }[];
  links: { label: string; to: string }[];
}

export const guides: Guide[] = [
  {
    path: '/interior-designers-bangalore',
    seoTitle: 'Interior Designers in Bangalore for Flats and Villas | DezignPool',
    description: 'DezignPool designs and builds full home interiors in Bangalore. See what is included, typical quotation range, materials, timeline and finished homes.',
    eyebrow: 'Home interiors · Bangalore',
    title: 'Interior designers in Bangalore,',
    accent: 'for flats, villas and houses.',
    intro: 'DezignPool is an interior design and construction team based in Yelenahalli, South Bangalore. We design, make and install full home interiors, from the first drawing to handover.',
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
      },
      {
        question: 'How much do home interiors cost in Bangalore?',
        paragraphs: [
          'Most home interior quotations we prepared from October to December 2026 were between about ₹6 lakh and ₹33 lakh, before GST. Three 3BHK flats among them came to about ₹10.5 lakh, ₹11.2 lakh and ₹28.5 lakh.',
          'Size alone does not set the price. The amount of woodwork, the finish on the shutters and the ceiling work make most of the difference.',
        ],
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
      },
      {
        question: 'Will I see my own rooms in 3D?',
        paragraphs: ['Yes. After booking we prepare 3D views of your own rooms, so you can settle the layout, colours and materials before production starts.'],
      },
      {
        question: 'Which Bangalore homes have you finished?',
        paragraphs: ['Our project pages show homes at Prestige Lakeridge, Century Ethos, Kolte Patil and Total Environment, and a private residence, with photographs of the finished rooms.'],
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
      },
      {
        question: 'Do you plan for Vastu, sun and wind?',
        paragraphs: ['Yes. Our proposals explain why each room is placed where it is, including sunlight, breeze and Vastu.'],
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
