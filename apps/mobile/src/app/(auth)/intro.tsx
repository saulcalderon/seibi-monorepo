import { markIntroDone } from '@/data/preferences/store';
import { IntroScreen } from '@/intro/intro-screen';

/** The Intro, before Login on a phone's first launch. «Saltar» and «Empezar» mark it done; the root layout's guards then open Login. */
export default function IntroRoute() {
  return <IntroScreen onFinish={markIntroDone} />;
}
