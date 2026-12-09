// Portfolio copy for the home page.

export const profile = {
  name: 'Logan Zhao',
  handle: 'LargoLardo',
  tagline: 'One of the builders of all time.',
  about: 'Systems Design Engineering student @ uwaterloo, working across machine learning, creative tools, and interactive systems.',
  location: 'Waterloo, ON',
  timeZone: 'America/Toronto',
  program: 'https://uwaterloo.ca/future-students/programs/systems-design-engineering',
  crest: '/uwaterloo-crest-cropped.png',
  space: '/space',
}

export const links = [
  { label: 'Email', href: 'mailto:logan.zhao@uwaterloo.ca', value: 'logan.zhao@uwaterloo.ca' },
  { label: 'GitHub', href: 'https://github.com/LargoLardo' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/logan-zhao-328653232' },
]

export const projects = [
  {
    title: 'PerspecLive',
    detail: 'Rehearse a film before shooting it: a screenplay becomes walkable 3D sets.',
    stack: 'TYPESCRIPT / THREE.JS / SWIFT / MODAL',
    date: 'October 2026',
    href: 'https://github.com/LargoLardo/perspeclive',
    image: '/perspeclive.jpg',
    highlights: [
      'Co-built a previz tool that turns a short-film screenplay into one walkable 3D set per scene: Claude breaks down the script, World Labs’ Marble generates each location as a gaussian splat, and every line is voiced with text-to-speech.',
      'Casts each character as a rigged LHM gaussian avatar at their real height, who idles, gestures, turns to whoever is speaking, and walks to new marks on cue.',
      'Pairs a phone as the handheld camera, in its browser or a native ARKit app, recording takes while the cast performs, then exports a storyboard and a CSV shot list for the crew.',
    ],
  },
  {
    title: 'Hold’em AI',
    detail: 'A heads-up no-limit poker AI trained with Monte Carlo CFR.',
    stack: 'C++ / PYTHON / POKERKIT / VERCEL',
    date: 'March 2026 — December 2026',
    href: 'https://github.com/LargoLardo/lard_plays_poker',
    site: 'https://lard-plays-poker.vercel.app',
    image: '/poker.jpg',
    highlights: [
      'Trained heads-up no-limit Texas Hold’em bots with external-sampling MCCFR, learning a policy that wins more than 10 big blinds per hour against basic heuristic agents.',
      'Rewrote training in C++ with Linear MCCFR, learned card clusters, full betting histories, and several raise sizes, running on every CPU core over one shared table.',
      'Play it in the browser, study its strategy hand by hand in a 13×13 explorer, or pit two versions against each other in an arena that plays every deal twice with the seats swapped.',
    ],
  },
  {
    title: 'Chess Engine',
    detail: 'A looped transformer chess engine, tested against a deeper one with three times the weights.',
    stack: 'PYTORCH / MCTS / ONNX / WEBGPU',
    date: 'December 2026',
    href: 'https://github.com/LargoLardo/lard_plays_chess',
    site: 'https://lardplayschess.vercel.app',
    image: '/chess.jpg',
    highlights: [
      'Extended neurochess, a transformer chess engine, to test whether a network that loops 2 blocks 4 times can match one with 8 separate blocks, training each on 63M positions from the Lichess evaluation database.',
      'Searching 400 positions per move, the looped network came within 31 Elo of the 8-block one with a third of the weights, and beat the same 2 blocks run once by 154 Elo.',
      'Plays rapid on Lichess as RecurrentLardo, and in the browser, where all three networks run on the visitor’s own GPU or CPU.',
    ],
  },
  {
    title: 'Advolve',
    detail: 'Evolving ad creatives with generative AI and predicted brain responses.',
    stack: 'NEXT.JS / THREE.JS / CLOUDFLARE / BASETEN',
    date: 'September 2026',
    href: 'https://github.com/LargoLardo/advolve',
    image: '/advolve.jpg',
    highlights: [
      'Built with a team at Hack the North 2026, Advolve turns a product brief into generations of image and video ads, each with an eight-gene genome (hook, visual, emotion, proof, CTA, palette, motion, and audio) bred through selection, crossover, and mutation.',
      'Reviews each take’s actual pixels, copy, and claims, then scores the shortlist with TRIBE, which predicts cortical response across four families of brain regions, shown on an interactive 3D cortex.',
      'Impact maps hide each element of an ad and measure how its score changes; set beside DeepGaze attention maps, they show what draws the eye but does nothing. It runs on Cloudflare Workers, Durable Objects, and Workflows, with GPU inference on Baseten.',
    ],
  },
]

export const experience = [
  {
    title: 'Software Engineer',
    date: 'September 2026 — December 2026',
    detail: [
      {
        lead: 'SafetyKit product reviews',
        text: 'Shipped the pipeline end to end: a Kafka consumer, continuous monitoring, and the jobs that submit products and collect results. It’s screened 61,000+ products across 190+ shops.',
      },
      {
        lead: 'Legal entity migration',
        text: 'Moved 210M+ legal entities off a bug-prone sync service with shadow reads, swapping per-caller wiring for one shared hook, with validation jobs and per-entity rollback as a safety net.',
      },
      {
        lead: 'Merchant onboarding',
        text: 'Built Rails and SQL tools for verification, data repair and PayPal remediation that got 1,400+ stuck onboardings moving again.',
      },
    ],
    logo: '/shopify-cropped.png',
    company: 'Shopify',
  },
  {
    title: 'Application Programmer',
    date: 'January 2026 — May 2026',
    detail: [
      {
        lead: 'Report QA app',
        text: 'Built with three teammates on the IBM Cognos API and Playwright, it checks 3,000+ reports an hour and keeps bad data out of the database.',
      },
      {
        lead: 'Reporting schema',
        text: 'Wrote a Redshift star schema in SQL with DBeaver, which helped organize 50,000+ reports.',
      },
      {
        lead: 'Audit log pipeline',
        text: 'Helped move Cognos audit logs into Redshift with an AWS Lambda ETL, so BI could monitor them.',
      },
    ],
    logo: '/govicon-cropped.png',
    company: 'Ontario Government',
  },
]

export const education = {
  school: 'Systems Design Engineering, Waterloo',
  detail: 'B.A.Sc. candidate · 3.9 GPA · President’s Scholarship of Distinction.',
  logo: '/uwaterloo-crest-cropped.png',
}
