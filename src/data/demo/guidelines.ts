// A small reference set, shown when the database holds no guidelines.
// Public recommendations in our own words, each checked against the linked page in December 2026.
import type { GuidelineDoc, GuidelineSource, Specialty } from '@/types/guidelines';

interface Entry {
  title: string;
  source: GuidelineSource;
  organization: string;
  specialty: Specialty;
  year: number;
  grade?: string;
  summary: string;
  detail: string;
  url: string;
  keywords?: string;
}

const USPSTF = 'https://uspstf.ahrq.gov/uspstf/recommendation/';
const uspstf = { source: 'USPSTF', organization: 'USPSTF' } as const;
const ADA_GOALS = 'https://diabetesjournals.org/care/article/50/Supplement_1/S144/173032/6-Glycemic-Goals-Hypoglycemia-and-Hyperglycemic';
const ada = { source: 'MANUAL', organization: 'ADA', specialty: 'Endocrinology', year: 2027, url: ADA_GOALS } as const;

const ENTRIES: Entry[] = [
  {
    title: 'High INR on warfarin without bleeding', source: 'MANUAL', organization: 'CHEST', specialty: 'Pharmacology', year: 2012, grade: '2B',
    summary: 'INR 4.5 to 10 with no bleeding: routine vitamin K is not advised.',
    detail: 'For an INR above 10 without bleeding, CHEST suggests oral vitamin K (grade 2C). Both statements apply only when there is no bleeding.',
    url: 'https://journal.chestnet.org/article/S0012-3692(12)60122-6/fulltext', keywords: 'anticoagulant reversal coumarin',
  },
  {
    title: 'Life-threatening bleeding on warfarin', source: 'MANUAL', organization: 'ASH', specialty: 'Pharmacology', year: 2018, grade: 'Conditional',
    summary: 'Stop warfarin, give IV vitamin K, and use 4-factor PCC rather than fresh frozen plasma.',
    detail: 'The recommendation addresses patients on a vitamin K antagonist for venous thromboembolism. Certainty of evidence is very low.',
    url: 'https://ashpublications.org/bloodadvances/article/2/22/3257/16107/American-Society-of-Hematology-2018-guidelines-for', keywords: 'INR anticoagulant reversal haemorrhage hemorrhage VTE',
  },
  {
    title: 'Sulfonylureas with warfarin', source: 'MANUAL', organization: 'FDA label', specialty: 'Pharmacology', year: 2021, grade: 'Label',
    summary: 'Coumarins may strengthen the glucose-lowering effect of glyburide: watch closely for hypoglycemia.',
    detail: 'When the coumarin is withdrawn, watch for loss of glycemic control. The label also notes that older adults are particularly susceptible to hypoglycemia and advises conservative dosing.',
    url: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=266884c8-283c-d094-e063-6394a90a6b38', keywords: 'INR interaction coumadin diabetes',
  },
  {
    ...ada, title: 'Glycemic goals for adults with diabetes', grade: 'A',
    summary: 'HbA1c below 7% suits many nonpregnant adults; individualize the goal.',
    detail: 'Usual capillary goals are 80 to 130 mg/dL before meals and below 180 mg/dL at the peak after meals. Less strict goals fit frailty, severe comorbidity or high hypoglycemia risk. Assess at least twice a year, and about every 3 months when not at goal or after a change in therapy.',
    keywords: 'A1c HbA1c glucose target older',
  },
  {
    ...ada, title: 'Deintensifying drugs that cause hypoglycemia', grade: 'B',
    summary: 'At high hypoglycemia risk, stop, reduce or replace insulin, sulfonylureas and meglitinides.',
    detail: 'Choose a lower-risk class where one is needed, and stay within the individualized glycemic goal.',
    keywords: 'sulfonylurea glyburide glipizide older diabetes',
  },
  {
    title: 'Metformin and kidney function', source: 'MANUAL', organization: 'FDA label', specialty: 'Endocrinology', year: 2019, grade: 'Label',
    summary: 'Contraindicated below eGFR 30; do not start at eGFR 30 to 45.',
    detail: 'If eGFR later falls below 45, weigh the benefit and risk of continuing; below 30, discontinue. Check eGFR at least yearly, and more often in older adults.',
    url: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=b51da8d7-ab4a-4c40-97c9-88bd379366d1', keywords: 'renal CKD diabetes lactic acidosis',
  },
  {
    title: 'High blood pressure in adults', source: 'MANUAL', organization: 'AHA/ACC', specialty: 'Cardiology', year: 2025,
    summary: 'Aim below 130/80 for most adults.',
    detail: 'Start medication at 140/90 or higher, or at 130/80 or higher with cardiovascular disease, stroke, diabetes, kidney disease or a 10-year PREVENT risk of 7.5% or more. Otherwise, try 3 to 6 months of lifestyle change first.',
    url: 'https://professional.heart.org/en/science-news/2025-high-blood-pressure-guideline/top-things-to-know', keywords: 'hypertension BP target',
  },
  {
    title: 'Long-term anticoagulation after venous thromboembolism', source: 'MANUAL', organization: 'CHEST', specialty: 'Pulmonology', year: 2021, grade: 'Strong',
    summary: 'For unprovoked VTE or a persistent risk factor, offer extended treatment with a DOAC.',
    detail: 'A vitamin K antagonist is the alternative when a DOAC cannot be used (weak recommendation). Reassess the decision at least once a year.',
    url: 'https://journal.chestnet.org/article/S0012-3692(21)01506-3/fulltext', keywords: 'DVT pulmonary embolism PE warfarin apixaban rivaroxaban',
  },
  {
    ...uspstf, title: 'Statins for primary prevention', specialty: 'Cardiology', year: 2022, grade: 'B',
    summary: 'Ages 40 to 75 with a risk factor and 10-year CVD risk of 10% or more: start a statin.',
    detail: 'With a risk of 7.5% to under 10%, offer selectively (grade C). Evidence is insufficient from age 76.',
    url: `${USPSTF}statin-use-in-adults-preventive-medication`, keywords: 'cholesterol lipids cardiovascular',
  },
  {
    ...uspstf, title: 'Screening for hypertension', specialty: 'Cardiology', year: 2021, grade: 'A',
    summary: 'Screen all adults 18 and older with office blood pressure.',
    detail: 'Confirm with measurements outside the clinic before starting treatment.',
    url: `${USPSTF}hypertension-in-adults-screening`, keywords: 'blood pressure BP',
  },
  {
    ...uspstf, title: 'Screening for prediabetes and type 2 diabetes', specialty: 'Endocrinology', year: 2021, grade: 'B',
    summary: 'Screen adults 35 to 70 who have overweight or obesity.',
    detail: 'Offer or refer people with prediabetes to effective preventive interventions.',
    url: `${USPSTF}screening-for-prediabetes-and-type-2-diabetes`, keywords: 'glucose A1c HbA1c',
  },
  {
    ...uspstf, title: 'Colorectal cancer screening', specialty: 'Oncology', year: 2021, grade: 'A',
    summary: 'Screen everyone aged 50 to 75 (grade A) and 45 to 49 (grade B).',
    detail: 'From 76 to 85, decide case by case, considering overall health, prior screening and preferences (grade C).',
    url: `${USPSTF}colorectal-cancer-screening`, keywords: 'colonoscopy FIT bowel',
  },
  {
    ...uspstf, title: 'Breast cancer screening', specialty: 'Oncology', year: 2024, grade: 'B',
    summary: 'Mammography every 2 years for women aged 40 to 74.',
    detail: 'Evidence is insufficient to assess screening at 75 and older.',
    url: `${USPSTF}breast-cancer-screening`, keywords: 'mammogram',
  },
  {
    ...uspstf, title: 'Lung cancer screening', specialty: 'Oncology', year: 2021, grade: 'B',
    summary: 'Yearly low-dose CT at 50 to 80 with 20 pack-years, smoking now or quit within 15 years.',
    detail: 'Stop once 15 years have passed since quitting, or when health limits life expectancy or the ability to have curative surgery.',
    url: `${USPSTF}lung-cancer-screening`, keywords: 'LDCT smoker tobacco',
  },
  {
    ...uspstf, title: 'Depression screening in adults', specialty: 'Mental Health Conditions and Substance Abuse', year: 2023, grade: 'B',
    summary: 'Screen all adults for depression, including older and pregnant or postpartum adults.',
    detail: 'Evidence is insufficient to assess screening for suicide risk.',
    url: `${USPSTF}screening-depression-suicide-risk-adults`, keywords: 'PHQ-9 mood',
  },
  {
    ...uspstf, title: 'Osteoporosis screening', specialty: 'Primary Care', year: 2025, grade: 'B',
    summary: 'Screen women 65 and older, and younger postmenopausal women at increased risk.',
    detail: 'Applies to people without known osteoporosis or fragility fracture. Evidence is insufficient for men.',
    url: `${USPSTF}osteoporosis-screening`, keywords: 'bone density DXA fracture',
  },
];

export const DEMO_GUIDELINES: GuidelineDoc[] = ENTRIES.map((e, i) => ({
  id: i + 1,
  title: e.title,
  content: e.detail,
  source: e.source,
  specialty: e.specialty,
  metadata: { organization: e.organization, publication_date: String(e.year), grade: e.grade, summary: e.summary, url: e.url, keywords: e.keywords },
  last_updated: `${e.year}-01-01`,
  created_at: `${e.year}-01-01`,
}));
