# Clinical decision support system, plus a medical scribe

A 2025 prototype of clinical decision support in the browser. It listens to a consultation, writes the notes, raises alerts while the doctor and patient talk, and answers clinical questions, all over a small pseudo-EMR.

[![Clinical decision support system with proactive alerts, scribe, notes and a pseudo-EMR (3 min 50 s)](https://cdn.loom.com/sessions/thumbnails/4c6c327fe0554e4caa6f5345789f72c2-b23743124f72c0d2.gif)](https://www.loom.com/share/4c6c327fe0554e4caa6f5345789f72c2)

The video shows the 2025 interface. Live demo, as it looks now: [foresight-cdss-mvp.vercel.app](https://foresight-cdss-mvp.vercel.app).

![The review after a visit: results, the note with its sources, the diagnosis and the orders to sign](docs/screenshot.jpg)

> This is a prototype, not a medical device, and not for clinical use. Every patient in it is synthetic: invented people on records from EMRBots' artificial patient dataset, with transcripts and notes generated for the prototype.

## What it does

- **Scribe and notes.** A consultation is transcribed live with Deepgram's medical model, speakers separated, with the alerts beside it as they are raised, each linked to the line that raised it. From the transcript it drafts a SOAP note, a diagnosis and a treatment plan, each editable in place, and drafts referral and prior authorization forms.
- **Clinical engine.** The pipeline behind those drafts. From the transcript and the chart it ranks differential diagnoses by likelihood, settles on a primary diagnosis with a confidence, plans treatment with a decision tree, writes the SOAP note, and drafts a referral or prior authorization when one is needed. Results are stored in FHIR-shaped tables (conditions, differentials, encounters).
- **Alerts.** While the consultation runs, each new stretch of transcript is picked up every ten seconds to be checked for drug interactions, missing labs, comorbidities, questions worth asking and diagnostic gaps, and when it ends the whole consultation goes to a reasoning model for review. Each pass is one call to OpenAI's Responses API (`OpenAIClient.processAlerts` in `src/lib/ai/gpt-models.ts`) with the patient's chart, its answer held to a schema of those alert types, and the alerts it raises are saved to the alerts table, where the alerts dashboard reads them. The ten seconds are kept in the browser (`useRealTimeAlerts` in `src/hooks/`), which sends each new stretch with the whole transcript; a pass needs nothing from the one before, so the passes run on serverless functions as they do on one long-running server.
- **Advisor.** A chat for clinical questions that can take a patient's chart as context, and writes and runs Python (OpenAI's Code Interpreter) to draw charts.
- **Pseudo-EMR.** The day's visits and what needs the doctor, a patient list, and a chart per patient: alerts, problems, medicines, allergies, each lab as a trend against its range, and past visits. There is also a searchable library of clinical guidelines (USPSTF, NICE, NCI PDQ, RxNorm).

The Demo button, on every page, plays one invented patient's visit from transcript to signed note, then asks the advisor about her. It needs no keys and costs nothing.

## Stack

Next.js 14 (App Router), React 18 and TypeScript, Tailwind CSS and shadcn/ui. Supabase (Postgres, with pgvector for the guidelines). OpenAI for the language models, Deepgram for transcription. Deployed on Vercel.

## Run it

You need Node 24, pnpm 10, a Supabase project, an OpenAI API key and, for live transcription, a Deepgram API key.

```
pnpm install
cp .env.example .env.local
```

Fill in `.env.local`:

| Variable | Used for |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | The Supabase project's URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Its anon key, for reads and writes from the app |
| `SUPABASE_SERVICE_ROLE_KEY` | Its service role key, for the server routes, the guideline ingestion and the data scripts |
| `OPENAI_API_KEY` | The advisor, the clinical engine, the alerts and the guideline embeddings (optional on demo deployments; all routes degrade cleanly without spend) |
| `TYPESAFE_API_KEY` | Optional: TypeSafe System One (`jev-latest`) actionability & alert-fatigue gate for real-time and post-consultation alerts |
| `DEEPGRAM_API_KEY` | Live transcription. It stays on the server, which trades it for a 30-second token each time the browser opens a transcription socket; the key needs Member permissions |
| `API_BASE_URL` | Only for `scripts/batch_clinical_engine_processing.ts`; defaults to `http://localhost:3000` |

The app was built with Supabase's anon and service role keys. Supabase is retiring those by the end of 2026 in favour of publishable and secret keys, which may need a newer `@supabase/supabase-js`.

Set up the database from `supabase/`: the migrations make the tables, and `supabase/seed.sql` adds one synthetic patient, Dorothy Robinson, with four encounters. With the [Supabase CLI](https://supabase.com/docs/guides/cli):

```
supabase link --project-ref <your-project-ref>
supabase db push --include-seed
```

Without it, run each file in `supabase/migrations/` in name order in the SQL editor, then `supabase/seed.sql`. The tables have no row-level security, so the anon key can read and write all of them: fine for synthetic data, not for anything else.

Then:

```
pnpm dev
```

and open `http://localhost:3000`.

The guidelines library starts empty. `pnpm run setup:guidelines` ingests and embeds the sources; see [docs/clinical-guidelines.md](docs/clinical-guidelines.md).

`pnpm build` builds without any keys set. `pnpm lint` passes with warnings. `pnpm test:unit` runs the Vitest suites (all 24 files / 163 tests pass). `pnpm test:py` tests the earlier Python prototype of the engine (`tests/test_clinical_engine.py`, 12/12 passing).

## Models & Zero-Spend Demo Safeguards

The model names are in `src/types/ai-models.ts` (`gpt-6-astra`, `gpt-6.1-sol`, and `gpt-6.1-terra`). Default clinical reasoning runs on `gpt-6-astra`, OpenAI's flagship reasoning model, with `gpt-6.1-sol` and `gpt-6.1-terra` registered for low-latency and multimodal clinical passes: the advisor through the Responses API with Code Interpreter (low reasoning effort, high in think mode), the clinical engine through Chat Completions, and the alerts during and after the consultation (low effort). When `TYPESAFE_API_KEY` is configured locally, `calibrateAlertsWithSystemOne` (`src/lib/ai/gpt-models.ts`) runs each candidate alert through TypeSafe System One (`/v1/systemone`, `jev-latest`) using a `noul` alert-fatigue gate and a 1–5 actionability `score` rubric before persisting it. When deployed without live API keys, the public demo runs strictly on pre-seeded clinical encounters and deterministic rule checks without incurring any API spend. The guideline search embeds with `text-embedding-3-large`, shortened to 1536 dimensions; documents and queries must share that model, so after changing it re-embed every document with `pnpm run setup:guidelines --embed-only`. Transcription is Deepgram's `nova-3-medical`, its newest medical model.

## Where things are

```
src/app/             pages, and the API routes under api/ (advisor, clinical-engine, alerts, forms, guidelines)
src/components/      the views, the consultation panel, the editors, and shadcn/ui under ui/
src/lib/             the clinical engine (clinicalEngineServiceV3.ts), the alerts, the Supabase data layer, prompts
src/services/        the guideline ingesters and search, and the guided demo
supabase/            migrations and the seed
scripts/             guideline setup, a batch run of the engine, and the synthetic data tools
tests/               Vitest, Playwright and Storybook
docs/                one guide per part
```

`src/clinical_engine_prototype/` is an earlier Python version of the engine. The app does not call it.

The guides in `docs/` go deeper: [the advisor](docs/advisor.md), [the clinical engine](docs/clinical-engine.md), [the alerts](docs/alert-system.md), [transcription](docs/transcription.md), [the guidelines](docs/clinical-guidelines.md), [the guided demo](docs/demo_system.md), [the architecture](docs/architecture.md) and [the front end](docs/frontend_guide.md). They were written as it was built, so some details have drifted. How the synthetic data was made is in [scripts/synthetic-data/](scripts/synthetic-data/).

## Licence

MIT, see [LICENSE](LICENSE).

By José (JJ) Martín Quesada, [@itsmartinwho](https://github.com/itsmartinwho).
