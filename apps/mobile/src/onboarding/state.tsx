import type { OdometerMeasure } from '@seibi/maintenance-engine/odometer';
import { useRouter, type Href } from 'expo-router';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { useAuth } from '@/auth/session';
import { useGarage } from '@/data/garage/use-garage';
import type { VehicleView } from '@/data/garage/types';
import { defaultMeasure, type Country } from '@/data/profile/countries';
import { deviceCountry } from '@/data/profile/device-country';
import { useProfile } from '@/data/profile/queries';
import { useRenderNudge } from '@/data/vehicle/render-nudge';
import { isPaintCode, type PaintCode } from '@/lib/paint';
import { identityFromUser } from '@/shell/identity';
import { startYear } from '@/vehicle/year-ruler-logic';

import { GOALS, initialName, nextStep, stepPosition, type Goal, type RecentWork, type Step } from './flow';

/** The car as answered so far. */
export interface CarAnswers {
  brand: string;
  model: string;
  year: number;
  color: PaintCode | null;
  measure: OdometerMeasure;
}

/**
 * The answers so far, shared by the steps (each step is its own screen in
 * the first run's stack). What each step asks is saved when it is answered,
 * so leaving halfway loses nothing: the car is in the garage from its paint
 * on, and the questions start from it the next time.
 */
interface FirstRunState {
  name: string;
  setName: (name: string) => void;
  goals: readonly Goal[];
  setGoals: (goals: Goal[]) => void;
  car: CarAnswers;
  setCar: (patch: Partial<CarAnswers>) => void;
  /** The car once it is in the garage. */
  vehicle: VehicleView | null;
  /** False after «Lo agrego después». */
  withCar: boolean;
  setWithCar: (withCar: boolean) => void;
  /** What was done in the last six months, and what of it is saved. */
  recent: readonly RecentWork[];
  setRecent: (recent: RecentWork[]) => void;
  savedRecent: readonly RecentWork[];
  setSavedRecent: (recent: RecentWork[]) => void;
  country: Country;
  setCountry: (country: Country) => void;
  city: string;
  setCity: (city: string) => void;
}

const FirstRunContext = createContext<FirstRunState | null>(null);

export function FirstRunProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const profile = useProfile();
  const { vehicles, refetch } = useGarage();
  const vehicle = vehicles[0] ?? null;
  // The car's image is drawn while the next questions are answered.
  useRenderNudge(vehicles, refetch);
  const fullName = auth.status === 'signed-in' ? identityFromUser(auth.session.user).fullName : null;

  const [name, setName] = useState(() => initialName(profile.data?.displayName, fullName));
  const [goals, setGoals] = useState<readonly Goal[]>(() => GOALS.filter((goal) => profile.data?.goals.includes(goal)));
  const [edited, setEdited] = useState<Partial<CarAnswers>>({});
  const [withCar, setWithCar] = useState(true);
  const [recent, setRecent] = useState<readonly RecentWork[]>([]);
  const [savedRecent, setSavedRecent] = useState<readonly RecentWork[]>([]);
  const [country, setCountry] = useState<Country>(() => profile.data?.country ?? deviceCountry());
  const [city, setCity] = useState(profile.data?.city ?? '');

  const car = useMemo<CarAnswers>(
    () => ({
      brand: vehicle?.brand ?? '',
      model: vehicle?.model ?? '',
      year: vehicle?.year ?? startYear(),
      color: isPaintCode(vehicle?.color) ? vehicle.color : null,
      measure: vehicle?.measure ?? defaultMeasure(country),
      ...edited,
    }),
    [vehicle, edited, country],
  );
  const setCar = useCallback((patch: Partial<CarAnswers>) => setEdited((current) => ({ ...current, ...patch })), []);

  const value = useMemo(
    () => ({ name, setName, goals, setGoals, car, setCar, vehicle, withCar, setWithCar, recent, setRecent, savedRecent, setSavedRecent, country, setCountry, city, setCity }),
    [name, goals, car, setCar, vehicle, withCar, recent, savedRecent, country, city],
  );
  return <FirstRunContext.Provider value={value}>{children}</FirstRunContext.Provider>;
}

export function useFirstRun() {
  const state = useContext(FirstRunContext);
  if (!state) throw new Error('useFirstRun outside the first run');
  return state;
}

/** Each step's screen in src/app/onboarding/. */
const STEP_HREF: Record<Step, Href> = {
  name: '/onboarding',
  goals: '/onboarding/goals',
  car: '/onboarding/car',
  paint: '/onboarding/paint',
  mileage: '/onboarding/mileage',
  weekly: '/onboarding/weekly',
  recent: '/onboarding/recent',
  level: '/onboarding/level',
  city: '/onboarding/city',
  ready: '/onboarding/ready',
  notifications: '/onboarding/notifications',
};

/** The step's place («3 de 11») and a way to the next one, pushed so the system's back returns. */
export function useStep(step: Step) {
  const router = useRouter();
  const { withCar } = useFirstRun();
  const advance = useCallback(
    // The car step decides whether there is a car, so it says so itself.
    (car = withCar) => {
      const next = nextStep(step, car);
      if (next) router.push(STEP_HREF[next]);
    },
    [router, step, withCar],
  );
  return { ...stepPosition(step, withCar), advance };
}
