// The cities the first run and Perfil offer. Any other is typed by hand, so
// this only has to hold where most people live.
import type { Country } from '@/data/profile/countries';
import { fold } from '@/vehicle/search';

export const CITIES: Record<Country, readonly string[]> = {
  SV: [
    'San Salvador', 'Santa Tecla', 'Soyapango', 'Santa Ana', 'San Miguel', 'Antiguo Cuscatlán', 'Mejicanos', 'Apopa', 'Ilopango', 'Ciudad Delgado',
    'Cuscatancingo', 'San Marcos', 'Ayutuxtepeque', 'San Martín', 'Tonacatepeque', 'Colón', 'La Libertad', 'Quezaltepeque', 'San Juan Opico',
    'Zaragoza', 'Nuevo Cuscatlán', 'Sonsonate', 'Acajutla', 'Izalco', 'Ahuachapán', 'Atiquizaya', 'Chalchuapa', 'Metapán', 'Usulután',
    'Jiquilisco', 'Santiago de María', 'La Unión', 'Santa Rosa de Lima', 'San Francisco Gotera', 'San Vicente', 'Zacatecoluca', 'Olocuilta',
    'Cojutepeque', 'Suchitoto', 'Ilobasco', 'Sensuntepeque', 'Chalatenango', 'Nueva Concepción', 'Aguilares', 'Panchimalco',
  ],
  US: [
    'Los Angeles', 'Houston', 'Washington', 'New York', 'Dallas', 'Miami', 'San Francisco', 'Las Vegas', 'Boston', 'Chicago', 'Silver Spring',
    'Hyattsville', 'Arlington', 'Alexandria', 'Hempstead', 'Brentwood', 'San Diego', 'San Jose', 'Oakland', 'Phoenix', 'Atlanta', 'Charlotte',
    'Austin', 'San Antonio', 'Fort Worth', 'Orlando', 'Tampa', 'Philadelphia', 'Baltimore', 'Newark', 'Elizabeth', 'Nashville', 'Denver',
    'Seattle', 'Salt Lake City', 'Omaha', 'Minneapolis', 'Columbus', 'Indianapolis', 'New Orleans',
  ],
};

/** How many show before searching. */
const FIRST = 5;

/** The cities to show for what was typed; a chosen one always stays in sight. */
export function cityOptions(country: Country, query: string, chosen: string): string[] {
  const all = CITIES[country];
  const typed = fold(query.trim());
  if (typed) return all.filter((city) => fold(city).includes(typed)).slice(0, FIRST + 1);
  const first = all.slice(0, FIRST);
  return chosen && !first.some((city) => fold(city) === fold(chosen)) ? [chosen, ...first] : [...first];
}

/** What was typed, when no city in the list is called that. */
export function ownCity(country: Country, query: string): string | null {
  const typed = query.trim();
  if (typed.length < 2 || CITIES[country].some((city) => fold(city) === fold(typed))) return null;
  return typed;
}
