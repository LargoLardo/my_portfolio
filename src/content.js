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
    title: 'Reminiscence',
    detail: 'iPhone video to VR-ready Gaussian splats in under two minutes.',
    stack: 'PYTORCH / SWIFT / UNITY / FASTAPI',
    date: 'April 2026 — June 2026',
    href: 'https://github.com/LargoLardo/reminiscence',
    image: '/reminiscence.png',
    highlights: [
      'Built a nine-stage pipeline that turns iPhone video into VR-ready Gaussian splats, connecting SwiftUI, FastAPI, COLMAP, FastGS, and Unity.',
      'Brought reconstruction time under two minutes by streamlining frame extraction, sparse reconstruction, training, and Unity prefab generation.',
    ],
  },
  {
    title: 'Hold’em AI',
    detail: 'An MCCFR poker solver that learned to beat heuristic agents.',
    stack: 'NUMPY / REACT / FLASK',
    date: 'March 2026 — October 2026',
    href: 'https://github.com/LargoLardo/lard_plays_poker',
    image: '/poker.png',
    highlights: [
      'Built a heads-up no-limit Texas Hold’em solver using external-sampling MCCFR with regret matching, training a policy that won more than 10 big blinds per hour against basic heuristics.',
      'Used Monte Carlo equity and potential calculations to group similar hands, reaching roughly 80% similarity to known solvers.',
      'Made training more than 10 times faster on an eight-core CPU with a multiprocessing chunk-and-merge pipeline.',
    ],
  },
  {
    title: 'Chess Engine',
    detail: 'A policy/value network paired with MCTS, trained through self-play.',
    stack: 'PYTORCH / MCTS / VITE',
    date: 'April 2026 — July 2026',
    href: 'https://github.com/LargoLardo/lard_plays_chess',
    image: '/chess.png',
    highlights: [
      'Built a hybrid reinforcement- and supervised-learning chess engine from scratch, pairing a policy/value network with MCTS/PUCT search to reach expert-level 2000 Elo strength through self-play.',
      'Improved runtime search speed by more than eight times using lazy inference batching, transposition tables, and cached board encodings for deeper searches within a fixed time budget.',
    ],
  },
  {
    title: 'Advolve',
    detail: 'Evolving ad creatives with generative AI and predicted brain responses.',
    stack: 'NEXT.JS / PYTORCH / CLOUDFLARE / BASETEN',
    date: 'September 2026',
    href: 'https://github.com/LargoLardo/advolve',
    image: '/advolve.jpg',
    highlights: [
      'Built with a team at Hack the North 2026, Advolve turns a product image and brief into generations of ad creatives through selection, crossover, and mutation.',
      'Uses TRIBE v2 to predict cortical responses and score candidates, guiding each round of creative evolution.',
      'An interactive family tree tracks each ad’s ancestry, traits, and scores, backed by durable Cloudflare workflows and GPU inference on Baseten.',
    ],
  },
]

export const experience = [
  {
    title: 'Software Engineer',
    date: 'September 2026 — December 2026',
    detail: [
      'Shipped the SafetyKit product review pipeline by building the continuous monitoring system, Kafka consumer, and submission/result jobs, screening and flagging 61,000+ products across 190+ shops, each above 5k GMV.',
      'Built the shadow-read migration of 210M+ legal entities off a bug-prone sync service by replacing per-caller wiring with one shared hook, validation jobs, fail-closed routing and a per-entity rollback task.',
      'Developed Ruby on Rails and SQL solutions for the merchant verification platform, building automated data-repair tools, safeguards, and PayPal remediation workflows, unblocking 1,400+ stalled merchant onboardings.',
    ],
    logo: '/shopify-cropped.png',
    company: 'Shopify',
  },
  {
    title: 'Application Programmer',
    date: 'January 2026 — May 2026',
    detail: [
      'Co-developed a QA app with a team of 4 using the IBM Cognos API and Playwright; it validates 3,000+ reports/hour and protects database integrity.',
      'Built a Redshift star schema with SQL in DBeaver, helping organize 50,000+ reports.',
      'Supported AWS Lambda ETL of Cognos audit logs into Redshift for BI monitoring.',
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
