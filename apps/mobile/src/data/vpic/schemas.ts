// NHTSA vPIC: a free catalog of makes and models by year. It covers the U.S.
// market; models sold only in Latin America (Hilux, NP300) are typed by hand.
// Its answers are checked with Zod before the Vehicle form reads them.
import { z } from 'zod';

/** Brands common in El Salvador and the U.S., shown before searching. */
export const POPULAR_BRANDS = [
  'Toyota',
  'Nissan',
  'Honda',
  'Hyundai',
  'Kia',
  'Mazda',
  'Chevrolet',
  'Ford',
  'Mitsubishi',
  'Suzuki',
  'Volkswagen',
  'Isuzu',
  'Jeep',
  'Subaru',
  'BMW',
  'Mercedes-Benz',
  'Audi',
  'Lexus',
  'Dodge',
  'RAM',
  'GMC',
  'Tesla',
  'Volvo',
  'Peugeot',
  'Renault',
  'BYD',
  'Chery',
  'JAC',
  'Great Wall',
  'Geely',
];

/** Models common here that the U.S. catalog doesn't have. */
const LOCAL_MODELS: Record<string, readonly string[]> = {
  toyota: ['Hilux', 'Fortuner', 'Hiace', 'Vitz', 'Rush', 'Agya', 'Prado', 'Etios', 'Corolla Cross', 'Raize', 'Avanza'],
  nissan: ['NP300', 'Frontier', 'March', 'Tiida', 'X-Trail', 'Qashqai', 'Urvan', 'Patrol', 'Kicks', 'Versa', 'Sunny', 'Almera'],
  honda: ['City', 'BR-V', 'WR-V', 'Fit'],
  hyundai: ['Grand i10', 'i10', 'i20', 'Creta', 'H1', 'H100', 'Getz', 'Atos', 'Accent'],
  kia: ['Picanto', 'Rio', 'K2700', 'Sonet', 'Seltos', 'Sportage', 'Morning', 'Stonic'],
  mazda: ['BT-50', 'Mazda2', 'Demio', 'CX-3', 'CX-30'],
  chevrolet: ['D-Max', 'Spark', 'Aveo', 'Onix', 'Beat', 'Sail', 'Captiva', 'Groove', 'Tracker'],
  ford: ['Ranger', 'EcoSport', 'Figo', 'Everest', 'Territory'],
  mitsubishi: ['L200', 'Montero', 'Montero Sport', 'Outlander Sport', 'ASX', 'Xpander', 'Lancer', 'Mirage', 'Nativa'],
  suzuki: ['Swift', 'Vitara', 'Grand Vitara', 'Jimny', 'Celerio', 'Alto', 'S-Presso', 'Baleno', 'Dzire', 'Ertiga', 'Ignis'],
  volkswagen: ['Gol', 'Amarok', 'Polo', 'Virtus', 'T-Cross', 'Nivus', 'Saveiro', 'Voyage'],
  isuzu: ['D-Max', 'MU-X'],
  peugeot: ['206', '207', '208', '301', '307', '308', '2008', '3008', '5008', 'Partner'],
  renault: ['Duster', 'Sandero', 'Logan', 'Stepway', 'Kwid', 'Koleos', 'Oroch', 'Captur'],
  byd: ['Dolphin', 'Dolphin Mini', 'Seal', 'Song Plus', 'Yuan Plus', 'Shark', 'Han', 'F3'],
  chery: ['Tiggo 2', 'Tiggo 4', 'Tiggo 7', 'Tiggo 8', 'QQ', 'Arrizo 5'],
  jac: ['S2', 'S3', 'S4', 'T6', 'T8', 'JS4'],
  'great wall': ['Wingle 5', 'Wingle 7', 'Poer', 'Haval H6', 'Jolion'],
  geely: ['Coolray', 'Azkarra', 'Emgrand', 'GX3 Pro', 'Okavango'],
};

export function localModels(make: string): readonly string[] {
  return LOCAL_MODELS[make.trim().toLowerCase()] ?? [];
}

/** `GetMakesForVehicleType/<type>`: only the fields Seibi reads. */
export const makesResponse = z.object({
  Results: z.array(z.object({ MakeName: z.string() })),
});

/** `GetModelsForMakeYear/make/<make>/vehicletype/<type>`: only the fields Seibi reads. */
export const modelsResponse = z.object({
  Results: z.array(z.object({ Model_Name: z.string() })),
});

export type MakesResponse = z.infer<typeof makesResponse>;
export type ModelsResponse = z.infer<typeof modelsResponse>;

function titleCase(value: string) {
  if (value.length <= 3) return value.toUpperCase();
  return value
    .toLowerCase()
    .replace(/(^|[\s-])([a-z])/g, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

const spanish = (a: string, b: string) => a.localeCompare(b, 'es');

/**
 * Each name once, however it is capitalised («Kia» and vPIC's «KIA»): the
 * first spelling seen wins, so the popular brands keep theirs.
 */
function oncePerName(names: string[]): string[] {
  const seen = new Map<string, string>();
  for (const name of names) {
    const key = name.toLocaleLowerCase('es');
    if (name && !seen.has(key)) seen.set(key, name);
  }
  return [...seen.values()];
}

/** The popular brands and every vPIC make, title-cased, once each (ignoring case), in Spanish order. */
export function makeNames(lists: MakesResponse[]): string[] {
  const fromVpic = lists.flatMap((list) => list.Results.map((r) => titleCase(r.MakeName.trim())));
  return oncePerName([...POPULAR_BRANDS, ...fromVpic]).sort(spanish);
}

/** A make's models, once each (ignoring case), in Spanish order. */
export function modelNames(body: ModelsResponse, local: readonly string[] = []): string[] {
  return oncePerName([...local, ...body.Results.map((r) => r.Model_Name.trim())]).sort(spanish);
}
