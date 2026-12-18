# Launch plan: redesign and new features in the native app

> **Temporary.** This file plans the launch of the native app
> (`apps/mobile`) and the move off the PWA (`apps/app`). Delete it in the
> PR that closes SEI-49. What is already true lives in
> [`ARCHITECTURE.md`](../ARCHITECTURE.md); design rules live in
> [`DESIGN.md`](./DESIGN.md); the reasons also go to the Linear document
> «Historial de decisiones». Replanned on 2026-12-01 (SEI-85); the first
> plan (port first, redesign later, launch by 2026-12-15) was agreed on
> 2026-11-11.

## Goal

Launch Seibi on the App Store **by 2027-02-15 at the latest**, with the
new identity and the launch features, then on Google Play, then shut the
PWA down.

**Redesign and new features ship in the launch.** The port is done
(milestone «2 · Migración»): every PWA screen has a native version. Those
screens are the working base; each launch ticket rebuilds its screen with
the «Seibi» design system and the features decided on 2026-12-01.

Done when:

1. Every screen in the Paper designs (SEI-89) is built, proven and live on
   the App Store (by 2027-02-15) and, after its closed test, on Google
   Play.
2. SEI-49 has shut down the PWA and removed Web Push.

## Decisions

| Decision | Why |
| --- | --- |
| The redesign and the new features ship in the launch, not after it. App Store by 2027-02-15; every screen designed and approved by 2026-12-19. The date moves before the scope does | The redesign changes every screen: launching the port and redesigning weeks later would build each screen twice and show early users two different apps (2026-12-01) |
| New identity, «Claro»: a showroom. The car on a lit platform, white cards on a near-white violet ground, black actions, violet `#5b45e0` as the accent, IBM Plex Sans, system icons, colour only for the four statuses. Light by default; dark works but is not art-directed. The app says «carro». It replaces the service-manual blueprint of 2026-12-01 | The realistic car is the base of the app, and a light showroom shows it best. Saúl approved the Paper screens («· Claro» in «Seibi — Flujos») on 2026-12-17 |
| Source of truth for design: the «· Claro» artboards in the Paper file «Seibi — Flujos» (SEI-89). `docs/DESIGN.md` describes the app as built | One place to design, one place that says what the code does |
| Agents build from the Paper screen named in the ticket. Behaviour the design doesn't change (Mileage write rules, the maintenance engine, data layer) stays as ported | Reuse what is proven; only what the design changes is new |
| Scope is set per ticket: each lists what is in and out (in Spanish, in Linear) and can be edited or cancelled before it starts | Granular control, without leaving scope to the agent that picks it up |
| Sign-in: Apple and Google only. No email at launch. Test sign-in: email + password in the `development` and `preview` EAS builds only, never in `production` | Fewer screens and support; Apple and Google sign-in can't be automated, and a hidden production login breaks App Review guideline 2.3.1 |
| Tabs: Inicio · Mi flota · Avisos · Asistente, plus the floating [+]. Perfil opens from the avatar on Inicio | Asistente joins Chat and Estimados; Perfil is visited rarely |
| Car image at launch: a realistic image of the exact model in a fixed three-quarter view, front to the right, on a transparent background. `gpt-image-2.6-sunburst` makes it from a reference car that sets the angle and light; `gpt-image-2.6-flare` repaints it in the other colours. Cached per make + model + year + paint; the app draws the platform and the shadow. An image per body type (8 + generic) in the same look is the fallback. In the UI it is «imagen», never «foto». The interactive render (camera, animation) stays the long-term goal, after launch | Saúl chose the realistic car as the base of the app; it replaces the side-view blueprint of 2026-12-01 (2026-12-16). On 5 cars Sunburst got 5 right on the first try and Flare 4, at about $0.03 an image. fal isn't available and Saúl has OpenAI credits |
| The exact front comes from a guide photo: a real photo of that version sent to OpenAI as a second reference. Two sources, both at launch. (1) The most common cars in El Salvador: one licensed photo per version, chosen by us, and their images made before launch. (2) Any other car: the image is made without a guide, and «No se parece a mi auto» lets the person take a photo of their own car, which becomes the guide for their image only | On 5 cars from 1998 to 2008 the body was always right but no front matched without a guide. With a photo 5 of 5 matched; with a written description 3 came close and 2 were invented (2026-12-16) |
| Seibi One ships in the launch (RevenueCat + Superwall). Free: 1 car, every safety feature unlimited, 15 Asistente questions a month. Seibi One: unlimited cars, unlimited Asistente, the history report PDF. $2.99 a month, $24.99 a year, a 7-day trial on the yearly plan only. The paywall shows only on the 2nd car, the question limit or «Generar reporte» | Charges the heaviest users without taking reminders from anyone |
| Routines are dropped; «Uso estimado» (km per week, from the first run and readings) replaces them | Same purpose, one number instead of a weekly schedule |
| Copy `apps/app/src/lib/` into `apps/mobile`; no shared data package. `packages/maintenance-engine` stays shared | The PWA is frozen and will be shut down; sharing would only couple the two |
| Icons: `expo-symbols`, one `{ ios, android }` name map (`src/ui/icon.tsx`). Drawn glyphs only where no system symbol exists (body types, parts) | Native on both platforms |
| Accessibility: WCAG 2.2 AA in Light and Night; every text pair in the design system is checked. High contrast comes after launch (SEI-70) | Cheap from the first screen, expensive to retrofit |
| Pace: at most 3 tickets in progress, and a new one starts only after one merges. Every PR merges into `main` without a human review once CI is green and the proof is in; never a direct push. Saúl is told after any merge that deploys migrations or Edge Functions, and approves destructive production changes first. The loop is in `AGENTS.md` → Ticket loop | Saúl doesn't want to be the review bottleneck (2026-11-11, 2026-11-16) |
| New native modules (fonts in the binary, RevenueCat, Superwall, PDF) go in one binary, built before TestFlight | EAS Update can fix JavaScript but can't add native code |
| Verification: every PR is proven at its tier (`AGENTS.md` → Prove it works) with the `verify` skill, locally before merge. A ticket runs only its own flow, on its main path, on iOS (Android only for platform-specific code); every flow on both platforms runs only when Saúl asks for it (`verify.sh batch`) | Proof from the running app is the merge gate; tiers keep small changes fast (2026-11-16, 2026-11-17) |
| Stack: Expo SDK 58, Unistyles 3, Zod at the Edge Function, vPIC and form boundaries, two app variants (Seibi Dev `com.seibiapp.app.dev`, Seibi `com.seibiapp.app`; `preview` builds the production app) | Proven in milestones 1 and 2 |
| References: Paradero (`~/Desktop/Personal/paradero`, MIT) for the native UI layer and check scripts; Zagged for auth, variants and OTA (patterns only) | Two apps that shipped |

## Scope

Every launch feature, by area. **New** = not in the app yet; **Redo** =
the ported screen is rebuilt with the new design and changes; **Keep** =
unchanged behaviour, new look only.

| # | Area | Feature | Call | Ticket |
| --- | --- | --- | --- | --- |
| 1 | First run | Splash and Login: Apple and Google | Keep | SEI-94 |
| 2 | First run | Intro: 3 animated slides with «Saltar» («Tu auto, en una ficha», «Sabes qué toca y cuándo», «Cuánto cuesta, antes de ir al taller») | Redo | SEI-94 |
| 3 | First run | Build the car's record: name, goals, make/model/year (Plot), paint, km (optional), km per week («No sé»), last 6 months of maintenance, knowledge level, city, the record revealed, «Avísame a tiempo» and push permission. Car required; no nickname; tips only with a cited source | Redo | SEI-95 |
| 4 | Inicio | Avatar and greeting, the car's name, the car's image on its platform with the status ring, odometer with «Actualizar», «Cambiar auto» under the car panel (2+ cars), «Próximos» top 3 with a count capsule, «Último servicio» | Redo | SEI-96 |
| 5 | Inicio | Savings: «Ahorraste $X este año» against the dealership range of Estimates the person already asked for, computed when shown, with «Invertido en tu {car}: $Y»; never negative | New | SEI-97 |
| 6 | Mi flota | Rows with the car's image, name, year, plate, odometer, worst status; active car first; search with 5+ cars; «Agregar auto» in the header [+] and the empty state | Redo | SEI-98 |
| 7 | Vehicle | Car panel; Historial (default, with savings) · Plan (intervals and sources) · Ficha (data, «Uso estimado», readings and corrections, «Retirar auto») | Redo | SEI-98 |
| 8 | Vehicle | Weekly Routines | Drop: «Uso estimado» replaces them | — |
| 9 | Avisos | All cars by urgency, chips with 2+ cars; «Posponer» 1 week / 1 month / 500 km with «Pospuestos» and «Lo has pospuesto N veces»; «Tu ficha está al N %»; hand-written Reminders with «Repetir cada año» and «Personal»; a push opens its Reminder | Redo | SEI-99 |
| 10 | Avisos | Appointments: «Agendar» from a Reminder → a notification the day before → «¿Ya fuiste?» → a prefilled Service | Redo | SEI-101 |
| 11 | [+] | Menu for the active car: Registrar servicio, Actualizar kilometraje, Agendar cita, Nuevo aviso; under «General», Agregar auto | Redo | SEI-100 |
| 12 | [+] | Record a Service: quick form plus «Más detalles» (shop, notes, invoice photo) | Redo | SEI-100 |
| 13 | [+] | Update Mileage: the number only | Redo | SEI-100 |
| 14 | Asistente | «Pregúntale a Seibi»: one assistant (Chat + Estimados) answering with Estimate cards, ranges and where to look, no store names; 15 questions a month free | Redo | SEI-102 |
| 15 | Perfil | From the avatar: Tú, Notificaciones (lead 300 / 500 / 1,000 km or 1 week; Appointments the day before), Apariencia, Ayuda, Legal, Cuenta (Seibi One, sign out, delete account) | Redo | SEI-103 |
| 16 | Seibi One | Subscription and paywall | New | SEI-104 |
| 17 | Seibi One | The car's history report as a PDF | New | SEI-105 |
| 18 | Backend | The car's image from OpenAI in `vehicle-render` | New | SEI-91 |
| 19 | Backend | Guide photos and ready-made images for the most common cars | New | to file (A) |
| 20 | Vehicle | «No se parece a mi auto»: a photo of the person's car guides a new image | New | to file (B) |

After launch (SEI-107): fuel, family sharing, CSV export, English,
widgets, reading the dashboard from a photo, naming stores, the
interactive 3D car.

## Tickets

Each ticket's Linear description holds its "in", "out", dependencies and
proof tier in Spanish. Milestone 1 is done but for SEI-79; milestone 2
(the port, SEI-53 to SEI-69 and SEI-80 to SEI-84) is done.

**State on 2026-12-17.** SEI-91 is built (its own PR). SEI-90, SEI-92 to
SEI-103 and the stand-in cars of SEI-88 are built together in one PR,
because the new theme changes every screen at once and Saúl asked for the
whole flow to try it. Left in milestone 4: (A), (B), SEI-104 and SEI-105.

### 3 · Diseño del lanzamiento (by 2026-12-19)

| Id | Title | Depends on |
| --- | --- | --- |
| SEI-86 | Components in the «Seibi» design system (Claude Design) | — |
| SEI-87 | Spike: the car's image with GPT Image 2.6 on 5 cars (done) | — |
| SEI-88 | Fallback images per body type | SEI-87 |
| SEI-89 | Every launch screen in Paper, approved by Saúl | SEI-86 |

### 4 · Rediseño y funciones (by 2027-01-31)

| Id | Title | Depends on |
| --- | --- | --- |
| SEI-90 | New theme: «Seibi» colours and IBM Plex | SEI-86 |
| SEI-91 | Backend: the car's image with OpenAI in `vehicle-render`, with an optional guide photo | SEI-87 |
| to file (A) | Guide photos and images for the most common cars | SEI-91 |
| to file (B) | «No se parece a mi auto»: the person's photo as the guide (migration) | SEI-91, SEI-93, SEI-98 |
| SEI-92 | New UI kit | SEI-90, SEI-89 |
| SEI-93 | Car component: image, platform, status ring | SEI-90, SEI-88 |
| SEI-94 | Login and the animated Intro | SEI-92 |
| SEI-95 | First run: build the car's record (migration) | SEI-92, SEI-93 |
| SEI-96 | Inicio | SEI-92, SEI-93 |
| SEI-97 | Savings against the dealership | SEI-96 |
| SEI-98 | Mi flota and the Vehicle detail | SEI-92, SEI-93 |
| SEI-99 | Avisos: snooze, record %, yearly repeat (migration) | SEI-92 |
| SEI-100 | Record a Service, Update Mileage, the [+] menu | SEI-92 |
| SEI-101 | Appointments loop | SEI-99 |
| SEI-102 | Asistente | SEI-92 |
| SEI-103 | Perfil from the avatar | SEI-92 |
| SEI-104 | Seibi One: RevenueCat and Superwall | SEI-92 |
| SEI-105 | History report PDF | SEI-98, SEI-104 |

### 5 · Prueba y lanzamiento (by 2027-02-15)

| Id | Title |
| --- | --- |
| SEI-71 | Recruit 12 testers for Play's closed test |
| SEI-106 | App Store launch: full run, edge-case pass, TestFlight, listing, App Review |
| SEI-79 | Set up «Continuar con Google» (client ids, Supabase provider) |

### 6 · Después del lanzamiento

SEI-107 (ideas), SEI-70 (high contrast), SEI-75 (own make and model
catalogue), SEI-49 (shut down the PWA), SEI-11 (3D, idea).

## Order and pace

1. Design: SEI-86 and SEI-87 now; SEI-88 and SEI-89 once the components
   exist. Saúl approves every screen by 2026-12-19.
2. As much as possible lands before 2027-01-01 (Saúl, 2026-12-16). SEI-88
   and SEI-91 wait for no screen, so they start now; SEI-90 starts when
   Saúl approves the Claro look in Paper. Then SEI-92, SEI-93 and the
   common cars' images (A).
3. SEI-92 and SEI-93, then the screens in parallel (at most 3 at a time),
   foundations of data first: SEI-95, SEI-96, SEI-98, SEI-99, SEI-100,
   SEI-102, SEI-104, then «No se parece a mi auto» (B), SEI-94, SEI-97,
   SEI-101, SEI-103, SEI-105.
4. One `preview` build with every native module as soon as SEI-90 and
   SEI-104 are in, to start Play's closed test.
5. Milestone 5: the full run, edge cases, TestFlight, App Review.

Rules:

- **At most 3 tickets in progress**, and a new one starts only after one
  merges.
- **Every ticket follows the Ticket loop** (`AGENTS.md`).
- A ticket that changes what is true updates `ARCHITECTURE.md` (and, from
  SEI-90 on, `docs/DESIGN.md`) in the same PR.
- **Every PR carries proof at its tier.** No proof, no merge.
- Work nobody has tried in Seibi starts with a short spike (see Gotchas).

## Launch

| By | What |
| --- | --- |
| Dec 19 | Every screen designed and approved |
| Dec 31 | Target: the car's image end to end, the theme, the kit, and the first screens |
| Jan 1 – Jan 31 | The rest of milestone 4: every screen, Seibi One |
| Early Feb | Full run on iOS and Android, edge-case pass, TestFlight |
| Feb 5 | Submitted to App Review, with ten days of slack for a rejection |
| **Feb 15** | **Live on the App Store, at the latest** |

- **Android:** Play's closed test needs 12 testers enrolled for 14
  consecutive days, then a production-access review of about 7 days. It
  starts with the first `preview` build, not with the finished app.
  Recruiting the testers is SEI-71.
- **Native code** (fonts, RevenueCat, Superwall, PDF) must be in the
  binary sent to review; EAS Update fixes JavaScript after launch.

## Gotchas

- **Store products before code.** RevenueCat and Superwall need the
  subscriptions created in App Store Connect and Play Console, and the
  paid-apps agreements signed. Saúl does that (a `wizard`) before SEI-104
  can be proven in sandbox.
- **Subscriptions in review.** App Review checks the paywall's price,
  trial and terms text, and a working «Restaurar compras».
- **The car's image can show the wrong version.** Without a guide photo the
  front often belongs to another year or market. One model year can also
  have two bodies by market, so a guide photo is per version, not only per
  make + model + year. SEI-91 also checks the body type and retries, then
  falls back to the body-type image.
- **Guide photos need a licence.** Most Wikimedia photos used in the test
  are CC BY-SA (credit, and share alike): check what that means for the
  images made from them, or use photos we own, before choosing any.
- **The person's photo is personal data.** It goes to OpenAI: the app says
  so before sending, hides the plate, keeps the photo and its image private
  to that Vehicle, and deletes the photo once the image is accepted. The
  privacy policy and both stores' data forms need it (SEI-106).
- **Clean the image before saving it.** Transparent images come with faint
  stray pixels around the car, and the car's size in the frame varies:
  SEI-91 clears the pixels, trims, and places every car at the same scale
  and ground line.
- **Migrations go to seibi-dev first** (SEI-95, SEI-99, maybe SEI-97,
  SEI-104's webhook); merging to `main` deploys to production.
- **Session size.** A Supabase session can exceed `expo-secure-store`'s
  ~2 KB limit; SEI-44's encrypted store handles it.
- **Session expiry on device.** Test background → foreground after the
  access token expires.
- **Currency on Hermes.** Keep `currencyDisplay` out of the formatters
  (SEI-53).
- **Android text.** RN 0.88 draws text about 1 px narrower than measured
  and flattens views; the kit's hanging thin space and the sample screen's
  `fit: ok` check exist for this (SEI-54). Look at Android screenshots by
  eye.
- **Detail screens inside each tab,** in the tab's own stack, or the tab
  bar vanishes (`ARCHITECTURE.md` → Navigation).
- **Keep `glb_path`** until the PWA is shut down (SEI-49); the frozen PWA
  selects it.
- **Runtime version:** the `fingerprint` policy; one EAS slug;
  `ITSAppUsesNonExemptEncryption` stays set.

## Open questions

- **Which cars are «common».** The list and how many versions it covers;
  (A) decides, from what is sold and registered in El Salvador.
- **How many new images per car.** «No se parece a mi auto» costs about
  $0.04 each time, so it needs a limit; (B) decides.
- **Play's "App access" credentials.** A dedicated test Google account
  for reviewers; confirm the form in SEI-106.
