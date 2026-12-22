# The guided demo

The Demo button, in the header of every page (and gone while the demo runs), plays one visit in three steps: **Visit** (the live transcript with alerts as they are raised), **Review** (results, note, diagnosis, orders, sign) and **Ask** (a question about the patient, answered with a chart and a table). It uses no keys, spends nothing and writes nothing to a database.

The steps are the product's own screens, fed a scripted case. `LiveVisit` and the parts of the review in `src/components/visit/` are what a real visit uses too, so a change to them changes both.

## Where things are

| File | What it holds |
|---|---|
| `src/data/demo/case.ts` | Dorothy Robinson's case: her history, the transcript, the alerts and the line that raises each, the results, the note with its sources, the diagnoses with their evidence, the orders, the letters, and the question with its answer. **The only place to edit her story**: her chart, the alerts page and the demo all read it. Its dates are worked out from today. |
| `src/data/demo/roster.ts` | The other patients of the day, invented. |
| `src/lib/demo/sample.ts`, `overlay.ts` | Lays those cases over the stored records. What is edited or signed on them lasts until the page is reloaded. |
| `src/contexts/DemoContext.tsx` | Which step the demo is on. The step is in the address (`?demo=visit`, `review`, `ask`), so it survives a reload and can be linked to. |
| `src/services/demo/demoTiming.ts` | Every wait in the demo, in one object (`DEMO_TIMING`), and the transcript laid out in time. |
| `src/components/demo/` | The button, the welcome on a first visit and the bar at the foot. The welcome (`DemoReel.tsx`) shows what the product gives, by animation: one set of bars is the voice, then the lines of the note, then the columns of a chart. Add a picture to it, not a sentence. |
| `src/components/visit/DemoVisit.tsx` | Hands the case to the visit's screens. |

With `prefers-reduced-motion` each turn of the transcript appears whole, at the same moment and in the same order.

## Tests

`tests/frontend/unit/lib/demoCase.test.ts` keeps the case consistent with itself (the note, the evidence and the answers give the same results; every order treats a diagnosis; quotes are her own words), and `demoTiming.test.ts` keeps its pace. `alertDeck.test.ts` covers which alert is in front.
