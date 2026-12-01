import type { Milestone, Vaccine } from './types';

// Routine childhood immunization schedule, loosely based on the WHO
// Expanded Programme on Immunization (EPI). Schedules vary by country, so
// check this against your national schedule before using it for real.

const WEEK = 7;
const MONTH = 30;

const MILESTONE_AGE: Record<Milestone, number> = {
  'Birth': 0,
  '6 weeks': 6 * WEEK,
  '10 weeks': 10 * WEEK,
  '14 weeks': 14 * WEEK,
  '6 months': 6 * MONTH,
  '9 months': 9 * MONTH,
  '15 months': 15 * MONTH,
};

export const MILESTONES = Object.keys(MILESTONE_AGE) as Milestone[];

const v = (
  id: string,
  name: string,
  shortName: string,
  disease: string,
  route: Vaccine['route'],
  milestone: Milestone,
): Vaccine => ({ id, name, shortName, disease, route, milestone, ageDays: MILESTONE_AGE[milestone] });

const PENTA = 'Diphtheria, tetanus, pertussis, hepatitis B, Hib';

export const VACCINES: readonly Vaccine[] = [
  v('bcg', 'BCG', 'BCG', 'Tuberculosis', 'Intradermal', 'Birth'),
  v('opv0', 'Oral polio vaccine 0', 'OPV 0', 'Polio', 'Oral', 'Birth'),
  v('hepb0', 'Hepatitis B birth dose', 'HepB 0', 'Hepatitis B', 'Intramuscular', 'Birth'),

  v('penta1', 'Pentavalent 1', 'Penta 1', PENTA, 'Intramuscular', '6 weeks'),
  v('opv1', 'Oral polio vaccine 1', 'OPV 1', 'Polio', 'Oral', '6 weeks'),
  v('pcv1', 'Pneumococcal conjugate 1', 'PCV 1', 'Pneumococcal disease', 'Intramuscular', '6 weeks'),
  v('rota1', 'Rotavirus 1', 'Rota 1', 'Rotavirus diarrhoea', 'Oral', '6 weeks'),

  v('penta2', 'Pentavalent 2', 'Penta 2', PENTA, 'Intramuscular', '10 weeks'),
  v('opv2', 'Oral polio vaccine 2', 'OPV 2', 'Polio', 'Oral', '10 weeks'),
  v('pcv2', 'Pneumococcal conjugate 2', 'PCV 2', 'Pneumococcal disease', 'Intramuscular', '10 weeks'),
  v('rota2', 'Rotavirus 2', 'Rota 2', 'Rotavirus diarrhoea', 'Oral', '10 weeks'),

  v('penta3', 'Pentavalent 3', 'Penta 3', PENTA, 'Intramuscular', '14 weeks'),
  v('opv3', 'Oral polio vaccine 3', 'OPV 3', 'Polio', 'Oral', '14 weeks'),
  v('pcv3', 'Pneumococcal conjugate 3', 'PCV 3', 'Pneumococcal disease', 'Intramuscular', '14 weeks'),
  v('ipv1', 'Inactivated polio vaccine', 'IPV', 'Polio', 'Intramuscular', '14 weeks'),

  v('vita1', 'Vitamin A supplement', 'Vit A', 'Vitamin A deficiency', 'Oral', '6 months'),

  v('measles1', 'Measles 1', 'MCV 1', 'Measles', 'Subcutaneous', '9 months'),
  v('yf', 'Yellow fever', 'YF', 'Yellow fever', 'Subcutaneous', '9 months'),
  v('mena', 'Meningococcal A conjugate', 'MenA', 'Meningitis A', 'Intramuscular', '9 months'),

  v('measles2', 'Measles 2', 'MCV 2', 'Measles', 'Subcutaneous', '15 months'),
];

export const VACCINES_BY_ID: ReadonlyMap<string, Vaccine> = new Map(VACCINES.map((x) => [x.id, x]));
