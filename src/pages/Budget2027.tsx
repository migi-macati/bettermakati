import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import SEO from '../components/SEO';
import sourceChecks from '../../data/budget2027/2026-11-03-source-page-checks.json';
import { compareProject } from '../lib/budget2027/comparison';
import { makatiScope } from '../lib/budget2027/scope';
import {
  loadCityProjects,
  loadNationalOverview,
  PROGRAMS,
} from '../lib/budget2027/client';
import type { NationalResult, Project } from '../lib/budget2027/client';

type CityResult = Awaited<ReturnType<typeof loadCityProjects>>;
const pesos = (value: number) =>
  new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(value);
const cell = (value: unknown) =>
  '"' +
  String(value ?? '')
    .replace(/^[=+@-]/, "'$&")
    .replaceAll('"', '""') +
  '"';
const linkStyle = 'font-semibold text-primary-800 underline underline-offset-4';

const needsStageNote = (row: Project) =>
  row.pdf_url.hgab2?.split('#')[0] === sourceChecks.house_second_source_review.url;

const enrolledVolume = sourceChecks.enrolled_volume_review;
const enrolledEntry = (row: Project) => row.dataset === 'dpwh'
  ? enrolledVolume.rows.find(entry => entry.id === row.id && entry.house_title === row.title)
  : undefined;
const senatePage = (page: number) =>
  `https://budget-assets.bettergov.ph/senate/2027/pdf/senate-r3-annex-a5.pdf#page=${page}`;
const enrolledPage = (page: number) => `${enrolledVolume.url}#page=${page}`;

export default function Budget2027() {
  const { i18n } = useTranslation();
  const fil = i18n.resolvedLanguage === 'fil';
  const t = (en: string, tl: string) => (fil ? tl : en);
  const [params, setParams] = useSearchParams();
  const query = params.get('q') || '';
  const program = PROGRAMS.find(p => p === params.get('program')) || '';
  const [city, setCity] = useState<CityResult>();
  const [national, setNational] = useState<NationalResult>();
  const [nationalError, setNationalError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    loadCityProjects('Makati', { signal: controller.signal })
      .then(value => {
        if (!controller.signal.aborted) setCity(value);
      })
      .catch(() => {});
    loadNationalOverview({ signal: controller.signal })
      .then(value => {
        if (!controller.signal.aborted) setNational(value);
      })
      .catch(() => {
        if (!controller.signal.aborted) setNationalError(true);
      });
    return () => controller.abort();
  }, [attempt]);
  const available =
    city?.programs.flatMap(p => (p.status === 'available' ? [p.result] : [])) ||
    [];
  const rawRows = available.flatMap(p => p.rows);
  const all = rawRows.filter(row => makatiScope(row) !== 'excluded');
  const comparisons = all.map(compareProject);
  const changeCounts = {
    unchanged: comparisons.filter(c => c.status === 'unchanged').length,
    increased: comparisons.filter(c => c.status === 'increased').length,
    decreased: comparisons.filter(c => c.status === 'decreased').length,
    unresolved: comparisons.filter(c => c.delta === null).length,
  };
  const comparisonText = (row: Project) => {
    const comparison = compareProject(row);
    switch (comparison.status) {
      case 'unchanged': return t('Unchanged · ₱0 difference', 'Walang pagbabago · ₱0 ang diperensya');
      case 'increased': return t(`Increased by ${pesos(comparison.delta!)}`, `Tumaas ng ${pesos(comparison.delta!)}`);
      case 'decreased': return t(`Decreased by ${pesos(-comparison.delta!)}`, `Bumaba ng ${pesos(-comparison.delta!)}`);
      case 'missing-nep': return t('NEP match unavailable; change unknown', 'Walang available na NEP match; hindi matukoy ang pagbabago');
      case 'missing-house': return t('House third-reading match unavailable; change unknown', 'Walang available na House third-reading match; hindi matukoy ang pagbabago');
      case 'unconfirmed': return t('Version match unconfirmed; change not calculated', 'Hindi kumpirmado ang version match; walang kinalkulang pagbabago');
    }
  };
  // Failed feeds are unknown, including when the remaining feeds are empty.
  const selectedUnavailable = city?.programs.some(
    p => p.dataset === program && p.status === 'unavailable'
  );
  const countsUnavailable = !all.length && !city?.completeQueries;
  const excludedCount = rawRows.length - all.length;
  const rows = all.filter(
    row =>
      (!program || row.dataset === program) &&
      `${row.title} ${row.office || ''}`
        .toLowerCase()
        .includes(query.toLowerCase())
  );
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const missing = t(
    'Not recorded in this version',
    'Walang nakatalang halaga sa bersyong ito'
  );
  const money = (value: number | null) =>
    value === null ? missing : pesos(value);
  const stageNote = t(
    'Source labels this copy second reading. Its footer says third reading. The stage is unconfirmed.',
    'Ikalawang pagbasa ang label ng source. Ikatlong pagbasa ang nasa ibaba ng pahina. Hindi pa tiyak ang bersyon.'
  );
  const stageLabel = t('House · second reading (unconfirmed)', 'Kamara · ikalawang pagbasa (hindi pa tiyak)');
  const exportCsv = () => {
    const header = [
      'id',
      'program',
      'official_title',
      'office',
      'nep_php',
      'house_second_php',
      'house_third_php',
      'nep_pdf',
      'house_second_pdf',
      'house_third_pdf',
      'source_commit',
      'built_at',
      'retrieved_at',
      'coverage',
      'location_scope',
      'nep_to_house_third_status',
      'nep_to_house_third_change_php',
      'house_second_source_note',
      'enrolled_php', 'enrolled_pdf', 'enrolled_printed_page', 'enrolled_title',
      'senate_verified_php', 'senate_verified_pdf',
    ];
    const values = rows.map(row => {
      const enrolled = enrolledEntry(row);
      const source = available.find(p =>
        p.rows.some(r => r.id === row.id && r.dataset === row.dataset)
      )!;
      return [
        row.id,
        row.dataset,
        row.title,
        row.office,
        row.nep_php,
        row.hgab2_php,
        row.hgab3_php,
        row.pdf_url.nep,
        row.pdf_url.hgab2,
        row.pdf_url.hgab3,
        source.meta.source_commit,
        source.meta.built_at,
        source.retrievedAt,
        'Whole-word Makati title candidates; not a citywide allocation; blank amount means missing',
        makatiScope(row),
        compareProject(row).status,
        compareProject(row).delta,
        needsStageNote(row) ? stageNote : null,
        enrolled?.amount_php,
        enrolled && enrolledPage(enrolled.pdf_page),
        enrolled?.printed_page,
        enrolled?.enrolled_title,
        enrolled?.senate_php,
        enrolled?.senate_pdf_page && senatePage(enrolled.senate_pdf_page),
      ];
    });
    const url = URL.createObjectURL(
      new Blob(
        [
          '\uFEFF' +
            [header, ...values].map(r => r.map(cell).join(',')).join('\r\n'),
        ],
        { type: 'text/csv;charset=utf-8' }
      )
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'makati-budget-2027-title-matches.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const versions: {
    key: keyof Pick<Project, 'nep_php' | 'hgab2_php' | 'hgab3_php'>;
    pdf: string;
    label: string;
  }[] = [
    { key: 'nep_php', pdf: 'nep', label: 'NEP 2027' },
    {
      key: 'hgab2_php',
      pdf: 'hgab2',
      label: t('House · second reading', 'House · ikalawang pagbasa'),
    },
    {
      key: 'hgab3_php',
      pdf: 'hgab3',
      label: t('House · third reading', 'House · ikatlong pagbasa'),
    },
  ];
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
      <SEO
        title={t('Budget 2027 and Makati', 'Budget 2027 at Makati')}
        description={t(
          'National budget proposals and source-linked Makati project matches.',
          'Mga panukala sa pambansang budget at mga proyektong may Makati sa pamagat, kasama ang sources.'
        )}
      />
      <header className="max-w-3xl space-y-3">
        <p className="text-sm font-semibold text-primary-700">
          {t(
            'National government · FY 2027',
            'Pambansang pamahalaan · FY 2027'
          )}
        </p>
        <h1 className="text-3xl font-bold text-gray-950">
          {t(
            'Budget 2027: What does it mean for Makati?',
            'Budget 2027: Ano ang ibig sabihin nito para sa Makati?'
          )}
        </h1>
        <p>
          {t(
            'Compare the executive proposal, House records and enrolled bill for the projects below. These figures describe proposed appropriations, not contracts, spending or completed work.',
            'Ihambing ang mga halaga sa panukala ng ehekutibo, mga tala ng Kamara at panukalang ipinadala sa Pangulo. Panukalang alokasyon ang mga halagang ito, hindi kontrata, aktuwal na gastos o natapos na proyekto.'
          )}
        </p>
        <p className="rounded-lg bg-amber-50 p-3 text-sm">
          {t(
            'The Senate approved HB 10858 on third reading on 10 December 2026. Sixteen senators voted yes, one voted no and one abstained. The House approved its version on 12 October. The bicameral conference committee finished reconciling the two versions on 15 December. The committee signed its report on 23 December. The Philippine Daily Inquirer reported that the House and Senate ratified it that afternoon. On 28 December, DZRH reported that the enrolled bill had reached Malacañang. The Palace confirmed receipt on 28 December. As of 1 January, presidential approval remained unverified. The ₱649.06 billion figure covers DPWH nationwide. On 1 January we matched all 11 retained entries to the enrolled bill. Its cover leaves the Republic Act number blank.',
            'Inaprubahan ng Senado ang HB 10858 sa ikatlong pagbasa noong 10 Disyembre 2026. Labing-anim ang bumoto ng oo, isa ang bumoto ng hindi at isa ang nag-abstain. Inaprubahan ng Kamara ang bersyon nito noong 12 Oktubre. Natapos noong 15 Disyembre ang pag-uusap ng komite ng Senado at Kamara para pag-isahin ang dalawang bersyon. Nilagdaan ng komite ang ulat nito noong 23 Disyembre. Ayon sa Philippine Daily Inquirer, niratipikahan ito ng Kamara at Senado nang hapong iyon. Iniulat ng DZRH noong 28 Disyembre na nakarating na sa Malacañang ang panukala. Kinumpirma ng Palasyo na natanggap nito ang panukala noong 28 Disyembre. Hanggang 1 Enero, wala pang nakumpirmang pag-apruba ng Pangulo. Para sa buong bansa ang ₱649.06 bilyong napagkasunduan para sa DPWH. Noong 1 Enero, itinugma namin ang lahat ng 11 tala sa panukalang ipinadala sa Pangulo. Blangko ang numero ng Republic Act sa pabalat.'
          )}
        </p>
        <p className="flex flex-wrap gap-4 text-sm">
          <a
            className={linkStyle}
            href="https://www.congress.gov.ph/media/press-releases/10320"
          >
            {t(
              'House approval · 12 October',
              'Pag-apruba ng House · 12 October'
            )}
          </a>
          <a
            className={linkStyle}
            href="https://www.pna.gov.ph/article/senate-passes-2027-budget-sets-basic-services-as-bicam-priority"
          >
            {t('Senate vote · 10 December', 'Botohan sa Senado · 10 Disyembre')}
          </a>
          <a className={`${linkStyle} inline-flex min-h-11 items-center`} href="https://www.abs-cbn.com/news/nation/2026/12/15/lawmakers-clear-proposed-p7-2-t-national-budget-after-3rd-bicam-session-0751">
            {t('Conference agreement · 15 December', 'Napagkasunduan ng komite · 15 Disyembre')}
          </a>
          <a className={`${linkStyle} inline-flex min-h-11 items-center`} href="https://www.abs-cbn.com/news/nation/2026/12/23/bicam-signs-proposed-p7-2-trillion-2027-national-budget-0920">
            {t('Committee signing, 23 December', 'Pagpirma ng komite, 23 Disyembre')}
          </a>
          <a className={`${linkStyle} inline-flex min-h-11 items-center`} href="https://www.dzrh.com.ph/post/reenacted-budget-possible-in-early-2027-as-national-budget-awaits-marcos-signature-recto">
            {t('DZRH report on submission to Malacañang', 'Ulat ng DZRH sa pagsusumite sa Malacañang')}
          </a>
          <a className={linkStyle} href={enrolledVolume.stage_source}>{t('Palace statement, 31 December', 'Pahayag ng Palasyo, 31 Disyembre')}</a>
          <a className={`${linkStyle} inline-flex min-h-11 items-center`} href="https://trib.al/QkpQ5Zj">
            {t('Inquirer report on ratification', 'Ulat ng Inquirer sa ratipikasyon')}
          </a>
          <a className={`${linkStyle} inline-flex min-h-11 items-center`} href="https://www.pna.gov.ph/article/p64906-b-dpwh-budget-okd-after-review-of-flagged-projects">
            {t('Nationwide DPWH amount', 'Pondo ng DPWH sa buong bansa')}
          </a>
          <a
            className={linkStyle}
            href="https://budget-transparency-portal.senate.gov.ph/schedules/gaa-2027"
          >
            {t(
              'Senate timetable · subject to change',
              'Iskedyul ng Senate · maaaring magbago'
            )}
          </a>
        </p>
        <aside className="space-y-2 text-sm" aria-label={t('Senate committee source check', 'Pagsusuri sa ulat ng komite ng Senado')}>
          <p>{t(
            'Source check, 7 December 2026. The Senate finance committee retained ₱85 million for the Amorsolo Creek wall between Dela Rosa Street and Gil Puyat Avenue, and ₱63 million for the Carmona pumping station. The annex gives two endpoints for the creek works and one point for the station.',
            'Pagsusuri noong 7 Disyembre 2026. Pinanatili ng komite sa pananalapi ng Senado ang ₱85 milyon para sa pader sa Amorsolo Creek mula Dela Rosa Street hanggang Gil Puyat Avenue, at ₱63 milyon para sa pumping station sa Carmona. Nasa annex ang dalawang dulo ng bahagi ng creek at isang lokasyon para sa pumping station.'
          )}</p>
          <p>{t(
            'The Senate version approved on 10 December keeps both amounts. The project entries and CSV include the enrolled amounts. These figures are proposed appropriations. Expenditure has not been verified.',
            'Pareho ang halaga ng bawat proyekto sa bersyong inaprubahan ng Senado noong 10 Disyembre at sa naunang ulat ng komite sa pananalapi ng Senado. Makikita sa mga tala ng proyekto at sa CSV ang mga halaga sa panukalang ipinadala sa Pangulo. Panukalang pondo ang mga halagang ito. Kailangan pa ng hiwalay na dokumento para malaman kung magkano ang nagastos.'
          )}</p>
          <p>{t(
            'The Senate retained ₱99 million for the Faraday Drainage Main. Its revised description starts the second segment at 160.148 instead of 000 and keeps the endpoint at 392.033. The first segment still runs from 000 to 424.465.',
            'Pinanatili ng Senado ang ₱99 milyon para sa Faraday Drainage Main. Sa bagong paglalarawan, sa 160.148 na nagsisimula ang ikalawang bahagi, mula sa dating 000. Sa 392.033 pa rin ito nagtatapos. Ang unang bahagi ay mula 000 hanggang 424.465.'
          )}</p>
          <p>{t(
            'The House listed a separate ₱28.5 million drainage project along South Super Highway from Faraday Street toward Gil Puyat Avenue. We could not match that project in Senate annex A-5. BetterGov lists ₱28.5 million in its Senate column but gives no Senate page for this entry. The enrolled bill lists ₱28.5 million for K0006+835 to K0007+081 and ₱99 million for the separate drainage main with the shorter second segment.',
            'May hiwalay na ₱28.5 milyon sa bersyon ng Kamara para sa drainage sa South Super Highway mula Faraday Street patungong Gil Puyat Avenue. Hindi namin natukoy ang katumbas na proyekto sa Annex A-5 ng Senado. ₱28.5 milyon ang nasa kolum ng Senado sa BetterGov, pero walang nakasaad na pahina ng Senado para rito. Sa panukalang ipinadala sa Pangulo, ₱28.5 milyon ang para sa K0006+835 hanggang K0007+081. Hiwalay ang ₱99 milyon para sa Faraday Drainage Main na may pinaikling ikalawang bahagi.'
          )}</p>
          <p><a className={`${linkStyle} inline-flex min-h-11 items-center`} href="https://budget.bettergov.ph/bicam/2027/approved">{t('BetterGov conference tracker', 'Talaan ng BetterGov sa budget conference')}</a></p>
          <p><a className={`${linkStyle} inline-flex min-h-11 items-center`} href="https://budget-assets.bettergov.ph/hgab/2027/pdf/hb10858-3r-vol-ic.pdf#page=322">{t('House highway drainage entry, printed page 314', 'Drainage sa highway sa bersyon ng Kamara, pahina 314')}</a></p>
          <a className={`${linkStyle} inline-flex min-h-11 items-center`} href="https://budget-assets.bettergov.ph/senate/2027/pdf/senate-cr-annex-a4.pdf#page=15">
            {t('Committee annex A-4, pages 15–16', 'Annex A-4 ng komite, pahina 15–16')}
          </a>
          <p><a className={`${linkStyle} inline-flex min-h-11 items-center`} href="https://budget-assets.bettergov.ph/senate/2027/pdf/senate-r3-annex-a5.pdf#page=33">{t('Senate third-reading annex A-5, PDF page 33', 'Annex A-5 sa ikatlong pagbasa ng Senado, pahina 33 ng PDF')}</a></p>
        </aside>
        <nav
          aria-label={t('On this page', 'Sa pahinang ito')}
          className="flex flex-wrap gap-4"
        >
          <a href="#national" className={linkStyle}>
            {t('National overview', 'Pambansang kabuuan')}
          </a>
          <a href="#makati-allocation" className={linkStyle}>
            {t('Allocation to Makati', 'Alokasyon sa Makati')}
          </a>
          <a href="#projects" className={linkStyle}>
            {t('Makati projects', 'Mga proyekto sa Makati')}
          </a>
          <a href="#method" className={linkStyle}>
            {t('Sources and limits', 'Sources at limitasyon')}
          </a>
        </nav>
      </header>
      <section
        id="national"
        className="space-y-3"
        aria-labelledby="national-heading"
      >
        <h2 id="national-heading" className="text-2xl font-bold">
          {t('The national proposal', 'Ang pambansang panukala')}
        </h2>
        <p className="max-w-3xl">
          {t(
            'DBM’s proposal prioritizes education, healthcare, social protection, food security and infrastructure. These national programs can matter to Makati residents even when their budgets have no city-specific project line. The figures below do not establish individual eligibility, local delivery or savings for the city.',
            'Kabilang sa mga prayoridad ng panukala ng DBM ang edukasyon, healthcare, social protection, food security at infrastructure. Mahalaga rin sa mga taga-Makati ang mga pambansang programang walang hiwalay na project line para sa lungsod. Hindi pinatutunayan ng mga halaga rito ang eligibility ng isang tao, lokal na serbisyo o matitipid ng lungsod.'
          )}
        </p>
        <p className="max-w-3xl text-sm">
          {t(
            'Original-table check, 3 November 2026: DBM’s Table I reports ₱7,200.19 billion for 2027 and ₱6,793.16 billion for 2026, a 5.99% increase. The API totals below agree at that published precision; their extra digits come from the API, not this rounded table.',
            'Pagsuri sa orihinal na table, 3 November 2026: ₱7,200.19 billion para sa 2027 at ₱6,793.16 billion para sa 2026 ang nasa Table I ng DBM, o 5.99% na pagtaas. Tugma rito ang API totals kapag ni-round sa parehong precision; mula sa API ang dagdag na digits, hindi sa rounded table na ito.'
          )}{' '}
          <a
            className={linkStyle}
            href="https://www.dbm.gov.ph/wp-content/uploads/NEP2027/Introduction.pdf#page=1"
          >
            {t(
              'DBM original Table I (PDF page 1)',
              'Orihinal na Table I ng DBM (PDF page 1)'
            )}
          </a>
        </p>
        {!national && !nationalError && (
          <p role="status">
            {t('Loading national figures…', 'Kinukuha ang pambansang datos…')}
          </p>
        )}
        {nationalError && (
          <p role="alert">
            {t(
              'National figures from the API could not be validated. The dated DBM table check above remains available.',
              'Hindi ma-validate ang pambansang datos mula sa API. Available pa rin sa itaas ang may petsang pagsuri sa DBM table.'
            )}
          </p>
        )}
        {national && (
          <>
            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border p-4">
                <dt>NEP 2027</dt>
                <dd className="text-2xl font-bold break-words">
                  {pesos(national.national.amount)}
                </dd>
              </div>
              <div className="rounded-xl border p-4">
                <dt>
                  {t(
                    '2026 GAA baseline in this dataset',
                    '2026 GAA baseline sa dataset na ito'
                  )}
                </dt>
                <dd className="text-2xl font-bold break-words">
                  {pesos(national.national.base_amount)}
                </dd>
              </div>
            </dl>
            <p className="max-w-3xl">
              {t(
                'This compares different years and budget stages: the 2027 proposal and the API’s 2026 enacted-budget baseline. It is not a national NEP-versus-House comparison. National programs may benefit Makati residents without a project titled “Makati”; no local share is estimated here.',
                'Magkaibang taon at yugto ng budget ang paghahambing na ito: panukala para sa 2027 at ang 2026 enacted-budget baseline ng API. Hindi ito pambansang NEP-versus-House comparison. Maaaring makinabang ang mga taga-Makati sa pambansang programa kahit walang “Makati” sa pamagat; walang tinatayang lokal na bahagi rito.'
              )}
            </p>
            <details className="rounded-lg border p-4">
              <summary className="cursor-pointer font-semibold">
                {t(
                  'Department and fund categories',
                  'Mga kategorya ng departamento at pondo'
                )}{' '}
                ({national.departments.length})
              </summary>
              <p className="mt-3 text-sm">
                {t(
                  'These are the API’s mutually exclusive categories, not the appropriation-source groups in DBM Table I. The API’s Automatic Appropriations amount differs from Table I; the category-by-category correspondence has not been independently reconciled. Do not compare these category amounts directly with Table I or add the two breakdowns together.',
                  'Mga hiwa-hiwalay na kategorya ito ng API, hindi ang mga grupo ayon sa pinagmulan ng appropriation sa Table I ng DBM. Magkaiba ang Automatic Appropriations amount ng API at Table I; hindi pa independiyenteng na-reconcile ang pagtutugma ng bawat kategorya. Huwag direktang ihambing ang mga halagang ito sa Table I o pagsamahin ang dalawang breakdown.'
                )}
              </p>
              <ul className="mt-3 divide-y">
                {national.departments.map(d => (
                  <li
                    key={d.id}
                    className="flex flex-wrap justify-between gap-2 py-2"
                  >
                    <span>{d.description}</span>
                    <span>{pesos(d.amount)}</span>
                  </li>
                ))}
              </ul>
            </details>
            <p className="text-sm text-gray-600">
              {t('Dataset generated', 'Ginawa ang dataset')}:{' '}
              {String(national.meta.generated_at || '—')} ·{' '}
              <a className={linkStyle} href={national.sourceUrl}>
                {t('National data source', 'Source ng pambansang datos')}
              </a>
            </p>
          </>
        )}
      </section>
      <section
        id="makati-allocation"
        aria-labelledby="makati-allocation-heading"
        className="space-y-4 rounded-xl border border-primary-200 bg-primary-50 p-4 sm:p-6"
      >
        <h2 id="makati-allocation-heading" className="text-2xl font-bold">
          {t('Proposed allocation to Makati City', 'Panukalang alokasyon sa Makati City')}
        </h2>
        <p className="max-w-3xl">
          {t(
            'DBM’s FY 2027 Budget of Expenditures and Sources of Financing (BESF), Table F.1, lists these allocations to Makati City. The columns describe different budget stages; they are not three years of actual spending.',
            'Nakalista sa Table F.1 ng FY 2027 Budget of Expenditures and Sources of Financing (BESF) ng DBM ang mga alokasyong ito sa Makati City. Magkakaiba ang budget stage ng bawat taon; hindi ito tatlong taon ng aktuwal na gastos.'
          )}
        </p>
        <dl className="grid gap-4 sm:grid-cols-3">
          {[
            ['2025', t('Actual obligation', 'Aktuwal na obligasyon'), '1,193.60'],
            ['2026', t('Adjusted program', 'Inayos na programa'), '1,386.72'],
            ['2027', t('Proposed program', 'Panukalang programa'), '1,535.75'],
          ].map(([year, stage, amount]) => (
            <div key={year} className="rounded-lg bg-white p-4">
              <dt className="text-sm font-semibold">{year} · {stage}</dt>
              <dd className="mt-2 text-xl font-bold tabular-nums">
                ₱{amount} {t('million', 'milyon')}
              </dd>
            </div>
          ))}
        </dl>
        <p className="max-w-3xl text-sm">
          {t(
            'This LGU allocation is separate from the national agency project candidates below and is not added to their amounts or CSV. It is not Makati’s total city budget or actual 2027 spending. The composition of this allocation has not been reconciled with Makati’s individual National Tax Allotment (NTA) notification; no development-fund amount is inferred here.',
            'Hiwalay ang alokasyong ito sa LGU sa mga kandidatong proyekto ng national agencies sa ibaba; hindi ito idinadagdag sa kanilang halaga o CSV. Hindi ito ang buong budget ng Makati o aktuwal na gastos sa 2027. Hindi pa naitugma ang mga bahagi nito sa indibidwal na abiso ng National Tax Allotment (NTA) para sa Makati; walang halagang ipinapalagay para sa development fund dito.'
          )}
        </p>
        <p className="text-sm">
          <a className={linkStyle} href="https://www.dbm.gov.ph/wp-content/uploads/BESF/BESF2027/F1.pdf#page=1">
            {t('DBM Table F.1 · printed page 558 / PDF page 1', 'DBM Table F.1 · pahinang 558 / PDF page 1')}
          </a>
          {' · '}{t('Source checked 16 November 2026', 'Sinuri ang source noong 16 Nobyembre 2026')}
        </p>
      </section>
      <section
        id="projects"
        className="space-y-4"
        aria-labelledby="projects-heading"
      >
        <h2 id="projects-heading" className="text-2xl font-bold">
          {t(
            'Projects with Makati in the title',
            'Mga proyektong may Makati sa pamagat'
          )}
        </h2>
        <p className="max-w-3xl">
          {t(
            'This list retains whole-word Makati title matches across four datasets. It excludes partial-word matches such as Lamakati in South Cotabato. Titles alone do not establish current city boundaries or the complete national allocation for Makati. Shared projects are labeled; their full amounts are not Makati-only allocations. Do not add different budget versions together or treat a missing amount as zero.',
            'Kasama rito ang mga pamagat na may hiwalay na salitang Makati sa apat na dataset. Hindi kasama ang bahagyang tugma gaya ng Lamakati sa South Cotabato. Hindi sapat ang pamagat para matiyak ang kasalukuyang hangganan ng lungsod o ang buong pambansang alokasyon nito. May label ang shared projects; hindi para sa Makati lamang ang buong halaga ng mga ito. Huwag pagsamahin ang mga bersyon ng budget o ituring na zero ang nawawalang halaga.'
          )}
        </p>
        {!city && (
          <p role="status">
            {t(
              'Loading and checking project records…',
              'Kinukuha at sinusuri ang project records…'
            )}
          </p>
        )}
        {city && (
          <>
            <ul
              className="flex flex-wrap gap-3 text-sm"
              aria-label={t('Dataset coverage', 'Sakop ng mga dataset')}
            >
              {city.programs.map(p => (
                <li key={p.dataset}>
                  <strong>{p.dataset.toUpperCase()}</strong>:{' '}
                  {p.status === 'available'
                    ? `${p.result.total} ${t('matches before location review', 'tugma bago suriin ang lokasyon')}`
                    : t('unavailable; not zero', 'hindi available; hindi zero')}
                </li>
              ))}
            </ul>
            {!city.completeQueries && (
              <p role="alert">
                {t(
                  'Some datasets failed validation or could not be loaded. Results below are partial.',
                  'May dataset na hindi ma-validate o makuha. Bahagi lamang ng resulta ang nasa ibaba.'
                )}
              </p>
            )}
            <section aria-labelledby="budget-changes-heading" className="rounded-xl border border-primary-200 bg-primary-50 p-4 space-y-2" data-budget-changes>
              <h3 id="budget-changes-heading" className="text-lg font-bold">{t('What changed?', 'Ano ang nagbago?')}</h3>
              <p>{t('NEP → House third reading, across all loaded Makati title candidates:', 'NEP → House third reading, para sa lahat ng nakuhang kandidatong may Makati sa pamagat:')}</p>
              {countsUnavailable ? (
                <p role="status">{t(
                  'Project changes cannot be counted: no Makati candidates were loaded and one or more datasets are unavailable.',
                  'Hindi mabilang ang pagbabago sa mga proyekto: walang nakuhang Makati candidates at may dataset na hindi available.'
                )}</p>
              ) : <p className="font-semibold">{t(
                `${changeCounts.unchanged} unchanged · ${changeCounts.increased} increased · ${changeCounts.decreased} decreased · ${changeCounts.unresolved} unresolved`,
                `${changeCounts.unchanged} walang pagbabago · ${changeCounts.increased} tumaas · ${changeCounts.decreased} bumaba · ${changeCounts.unresolved} hindi matukoy`
              )}</p>}
              <p className="text-sm">{t(
                'A missing match does not prove that a project was added or removed. These counts cover available title matches, not every Makati allocation. Filters below do not change this summary.',
                'Hindi patunay ang nawawalang match na may idinagdag o inalis na proyekto. Sakop ng bilang ang available na title matches, hindi lahat ng alokasyon para sa Makati. Hindi binabago ng filters sa ibaba ang buod na ito.'
              )}</p>
              {!city.completeQueries && <p className="text-sm font-semibold">{t('Partial results: one or more datasets are unavailable.', 'Bahagi lamang ng resulta: may dataset na hindi available.')}</p>}
            </section>
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1">
                {t(
                  'Filter title or office',
                  'Salain ayon sa pamagat o opisina'
                )}
                <input
                  className="rounded border border-gray-400 p-2"
                  value={query}
                  onChange={e => update('q', e.target.value)}
                />
              </label>
              <label className="flex flex-col gap-1">
                {t('Program dataset', 'Dataset ng programa')}
                <select
                  className="rounded border border-gray-400 p-2"
                  value={program}
                  onChange={e => update('program', e.target.value)}
                >
                  <option value="">
                    {t(
                      'All available datasets',
                      'Lahat ng available na dataset'
                    )}
                  </option>
                  {PROGRAMS.map(p => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="rounded border px-3 py-2"
                onClick={() => {
                  const p = new URLSearchParams(params);
                  p.delete('q');
                  p.delete('program');
                  setParams(p);
                }}
              >
                {t('Reset filters', 'I-reset ang filters')}
              </button>
              <button
                type="button"
                disabled={!rows.length}
                className="rounded bg-primary-800 px-3 py-2 text-white disabled:opacity-50"
                onClick={exportCsv}
              >
                {t('Export filtered CSV', 'I-export ang naka-filter na CSV')}
              </button>
            </div>
            <p className="text-sm">
              {excludedCount}{' '}
              {t(
                'partial-word matches excluded from this list and CSV.',
                'partial-word matches ang hindi isinama sa listahan at CSV.'
              )}
            </p>
            {selectedUnavailable ? (
              <p role="status">{t(
                'Selected dataset is unavailable; its matching project count is unknown. Retry data or choose an available dataset.',
                'Hindi available ang napiling dataset; hindi matukoy ang bilang ng tugmang proyekto. Subukang kunin muli ang datos o pumili ng available na dataset.'
              )}</p>
            ) : countsUnavailable && !program ? (
              <p role="status">{t(
                'Project count is unknown while datasets are unavailable.',
                'Hindi matukoy ang bilang ng proyekto habang may dataset na hindi available.'
              )}</p>
            ) : <p role="status">
              {rows.length} / {all.length}{' '}
              {t(
                'Makati title candidates',
                'kandidatong may Makati sa pamagat'
              )}
            </p>}
            {!rows.length && !selectedUnavailable && (!countsUnavailable || !!program) && (
              <p>
                {t(
                  'No matching records in the available data. This does not mean there is no funding.',
                  'Walang tugmang record sa available na datos. Hindi ibig sabihin nito na walang pondo.'
                )}
              </p>
            )}
            <ul className="space-y-4">
              {rows.map(row => {
                const enrolled = enrolledEntry(row);
                return (
                <li
                  key={`${row.dataset}:${row.id}`}
                  className="rounded-xl border border-gray-200 bg-white p-4 sm:p-5"
                >
                  <h3 className="font-bold text-lg break-words">{row.title}</h3>
                  <p className="mt-1 text-sm text-gray-600">
                    {row.dataset.toUpperCase()} ·{' '}
                    {row.office ||
                      t('Office not recorded', 'Walang nakatalang opisina')}
                  </p>
                  {makatiScope(row) === 'shared' && (
                    <p className="mt-2 text-sm font-semibold">
                      {t(
                        'Shared Makati–Mandaluyong project. The amount covers the project, not Makati’s share.',
                        'Shared project ng Makati–Mandaluyong. Para sa proyekto ang halaga, hindi bahagi ng Makati lamang.'
                      )}
                    </p>
                  )}
                  {row.held && (
                    <p className="mt-2 text-amber-900">
                      {t(
                        'Unconfirmed match across versions',
                        'Hindi pa kumpirmado ang pagtutugma sa mga bersyon'
                      )}
                    </p>
                  )}
                  <p className="mt-3 text-sm font-semibold" data-project-change>
                    {t('NEP → House third reading: ', 'NEP → House third reading: ')}{comparisonText(row)}
                  </p>
                  <dl className="mt-3 grid gap-4 md:grid-cols-3">
                    {versions.map(v => {
                      const label = v.pdf === 'hgab2' && needsStageNote(row) ? stageLabel : v.label;
                      return (
                        <div key={v.key}>
                          <dt className="text-sm text-gray-600">{label}</dt>
                          <dd className="font-semibold">{money(row[v.key])}</dd>
                          <dd>
                            {row.pdf_url[v.pdf] && (
                              <a
                                className={`${linkStyle} text-sm`}
                                href={row.pdf_url[v.pdf]!}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {t(
                                  'Open source PDF page',
                                  'Buksan ang pahina sa source PDF'
                                )}{' '}
                                · {label}
                              </a>
                            )}
                          </dd>
                        </div>
                      );
                    })}
                    {enrolled && <div>
                      <dt className="text-sm text-gray-600">{t('Senate third reading', 'Ikatlong pagbasa sa Senado')}</dt>
                      <dd>{enrolled.senate_pdf_page ? (
                        <a className={linkStyle} href={senatePage(enrolled.senate_pdf_page)}>
                          {money(enrolled.senate_php ?? null)} · A-5 (PDF {enrolled.senate_pdf_page})
                        </a>
                      ) : t('Senate amount unverified', 'Hindi pa beripikado ang halaga sa Senado')}</dd>
                    </div>}
                    {enrolled && <div>
                      <dt>{t('Enrolled bill', 'Panukalang ipinadala sa Pangulo')}</dt>
                      <dd className="font-semibold">{money(enrolled.amount_php)}</dd>
                      {enrolled.enrolled_title !== row.title && <dd lang="en">{enrolled.enrolled_title}</dd>}
                      <dd><a className={linkStyle} href={enrolledPage(enrolled.pdf_page)}>{t('Volume I-C, printed page', 'Tomo I-C, nakalimbag na pahina')} {enrolled.printed_page} (PDF {enrolled.pdf_page})</a></dd>
                    </div>}
                  </dl>
                </li>
                );
              })}
            </ul>
            {all.length > 0 && <p className="text-sm">
              {
                all.filter(
                  r =>
                    r.lat !== null &&
                    r.lon !== null &&
                    Math.abs(r.lat) <= 90 &&
                    Math.abs(r.lon) <= 180 &&
                    (r.lat !== 0 || r.lon !== 0)
                ).length
              }{' '}
              / {all.length}{' '}
              {t(
                'records have valid coordinates. Missing coordinates remain in this list; no locations are inferred from office addresses.',
                'record ang may valid coordinates. Nananatili sa listahan ang walang coordinates; hindi ginagamit ang address ng opisina bilang lokasyon ng proyekto.'
              )}
            </p>}
          </>
        )}
        {(nationalError ||
          city?.programs.some(p => p.status === 'unavailable')) && (
          <button
            className="rounded border px-4 py-2"
            onClick={() => {
              setCity(undefined);
              setNational(undefined);
              setNationalError(false);
              setAttempt(n => n + 1);
            }}
          >
            {t('Retry data', 'Subukang kunin muli ang datos')}
          </button>
        )}
      </section>
      <section
        id="method"
        className="max-w-3xl space-y-3"
        aria-labelledby="method-heading"
      >
        <h2 id="method-heading" className="text-2xl font-bold">
          {t('Sources, dates and limits', 'Sources, petsa at limitasyon')}
        </h2>
        <p>
          {t(
            'Data: BetterGov.PH Budget API, an independent, unofficial reading of budget documents. Project pairings are comparison candidates; a line missing from a snapshot does not prove an insertion, deletion or wrongdoing. Original project titles and agency names are retained in their source language in both views.',
            'Datos: BetterGov.PH Budget API, isang independent at unofficial na pagbasa ng budget documents. Kandidato pa lamang sa paghahambing ang pagtutugma ng proyekto; ang wala sa snapshot ay hindi patunay ng insertion, deletion o iregularidad. Pinananatili sa parehong wika ang orihinal na project titles at pangalan ng ahensya mula sa source.'
          )}
        </p>
        <p>
          {t(
            'On 3 November 2026, BetterMakati checked all 32 recorded version amounts for the 11 retained candidates against their linked source PDF pages: 11 from the file labeled House second reading, 11 from House third reading and 10 from the NEP. Filmore’s missing NEP match remains unknown, not proof that the project was absent. This does not verify city boundaries or later data revisions. PDF page numbers may differ from printed page numbers.',
            'Noong 3 November 2026, sinuri ng BetterMakati ang lahat ng 32 nakatalang halaga para sa 11 kandidatong proyekto sa mga naka-link na source PDF page: 11 sa file na may label na House second reading, 11 sa House third reading at 10 sa NEP. Hindi pa tiyak ang nawawalang NEP match ng Filmore; hindi ito patunay na wala ang proyekto. Hindi nito vine-verify ang hangganan ng lungsod o susunod na pagbabago sa datos. Maaaring magkaiba ang PDF page number at naka-print na page number.'
          )}
        </p>
        <p>
          <strong>{t('Source clarification · 28 November 2026. ', 'Paglilinaw sa source · 28 Nobyembre 2026. ')}</strong>
          {t(
            'All six cited pages in the file labeled House second reading use a third-reading footer. We verified the printed amounts. We are still checking which version the House approved on second reading. ',
            'Ikatlong pagbasa ang nasa ibaba ng anim na pahinang sinipi mula sa file na may label na ikalawang pagbasa. Natiyak namin ang mga halagang nakalimbag. Sinusuri pa namin kung aling bersyon ang inaprubahan ng Kamara sa ikalawang pagbasa. '
          )}
          <a className={linkStyle} href={sourceChecks.house_second_source_review.url + '#page=273'}>
            {t('Inspect the bridge entry on printed page 265 (PDF page 273)', 'Tingnan ang proyekto sa tulay sa pahina 265 (pahina 273 sa PDF)')}
          </a>
        </p>
        <ul className="space-y-2 text-sm break-words">
          {available.map(r => (
            <li key={String(r.meta.dataset_key)}>
              <a className={linkStyle} href={r.sourceUrl}>
                {String(r.meta.dataset_key).toUpperCase()} API
              </a>{' '}
              · {t('Built', 'Ginawa')}: {String(r.meta.built_at)} ·{' '}
              {t('Retrieved', 'Nakuha')}: {r.retrievedAt}
              <br />
              {t('Source commit', 'Source commit')}:{' '}
              {String(r.meta.source_commit)}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-4">
          <a
            className={linkStyle}
            href="https://budget.bettergov.ph/hgab/2027/methodology"
          >
            {t('BetterGov methodology', 'Pamamaraan ng BetterGov')}
          </a>
          <a className={linkStyle} href="https://budget.bettergov.ph/docs">
            {t('API documentation', 'Dokumentasyon ng API')}
          </a>
          <Link className={linkStyle} to="/projects-budget">
            {t('Makati city budget', 'Budget ng lungsod ng Makati')}
          </Link>
          <Link className={linkStyle} to="/accountability">
            {t('Procurement and accountability', 'Procurement at pananagutan')}
          </Link>
        </div>
        <p>
          {t(
            'City budgets, national appropriations and procurement records are different measures. This page does not combine them, estimate Makati’s share of national programs or infer savings for the city.',
            'Magkaibang sukatan ang city budget, pambansang alokasyon at procurement records. Hindi pinagsasama ang mga ito rito, tinatantya ang bahagi ng Makati sa pambansang programa o ipinapalagay ang matitipid ng lungsod.'
          )}
        </p>
      </section>
    </div>
  );
}
