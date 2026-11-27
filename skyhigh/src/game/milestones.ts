export interface Milestone {
  id: string;
  ft: number;
  label: string;
  banner: string;
}

/**
 * Altitude milestones (feet above ground). Verified 2026-11-27:
 * - Treetops ~100 ft: game approximation of a tall mature forest canopy
 *   (~30 m). Not a precise figure; canopy height varies widely by forest.
 * - Hot-air balloons ~1,000 ft: 14 CFR § 91.119 requires ≥500 ft AGL over
 *   rural areas; commercial operators describe typical rides at 1,000–5,000 ft
 *   AGL (Rainbow Ryders, "How High Can a Hot Air Balloon Fly?"). The FAA
 *   Balloon Flying Handbook (FAA-H-8083-11B) gives no single typical figure.
 * - Cloud deck ~5,000 ft: low clouds (incl. cumulus) have bases below 6,500 ft
 *   (NWS Louisville, weather.gov/lmk/cloud_classification).
 * - Everest summit 29,032 ft (8,848.86 m): joint China–Nepal survey announced
 *   8 Dec 2020.
 * - Airliners cruise ~35,000 ft: typical jet cruise is ~31,000–38,000 ft;
 *   FAA RVSM airspace spans FL290–FL410 (14 CFR Part 91 Appendix G).
 * - Highest bird on record ~37,000 ft: a Rüppell's vulture (Gyps rueppellii)
 *   struck an airliner over Abidjan, Ivory Coast, on 29 Nov 1973.
 *   Laybourne, R. C. (1974), "Collision between a vulture and an aircraft at
 *   an altitude of 37,000 feet", Wilson Bulletin 86(4): 461–462. Guinness lists
 *   11,300 m. (Some experts doubt the bird was flying at that height under
 *   its own power; the altitude itself is the pilot's recorded figure.)
 * - Rarefied Air 42,000 ft: a perfect day, 700 points × 60 ft.
 */
export const MILESTONES: readonly Milestone[] = [
  { id: 'trees', ft: 100, label: 'Treetops', banner: 'Above the treetops' },
  { id: 'balloons', ft: 1_000, label: 'Hot-air balloons', banner: 'Passing the balloons' },
  { id: 'clouds', ft: 5_000, label: 'Cloud deck', banner: 'Through the cloud deck' },
  { id: 'everest', ft: 29_032, label: "Everest's summit", banner: 'Higher than Everest' },
  { id: 'airliners', ft: 35_000, label: 'Airliners cruising', banner: 'Cruising with the airliners' },
  { id: 'vulture', ft: 37_000, label: "Rüppell's vulture, 1973", banner: 'Beat the vulture!' },
  { id: 'rarefied', ft: 42_000, label: 'Rarefied Air', banner: 'Rarefied Air. A perfect day.' },
];

export function highestMilestone(ft: number): Milestone | null {
  let best: Milestone | null = null;
  for (const m of MILESTONES) if (ft >= m.ft) best = m;
  return best;
}

/** Milestones crossed when climbing from `from` to `to` feet. */
export function crossed(from: number, to: number): Milestone[] {
  return MILESTONES.filter((m) => from < m.ft && to >= m.ft);
}
