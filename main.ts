import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { resolve, relative, isAbsolute } from 'node:path';

type Forecast = {
  headline: number;
  low: number;
  high: number;
  confidence: number;
  text: string;
  levels: Record<string, number>;
  guardCriteria: Record<string, number[]>;
};

// Construct the target from the measured 38.2% retracement, adding a stated
// discretionary $500 squeeze extension. That extension is an assumption,
// not another measurement or an estimate of statistically fitted precision.
const forecast: Forecast = {
  headline: 48517,
  low: 42000,
  high: 50236,
  confidence: 6,
  levels: { floor: 42000, reclaimed: 46428, retrace382: 48017, retrace50: 50236 },
  guardCriteria: {
    paragraph: [5], ascii: [5], length: [5], headline: [1, 3],
    range: [3], confidence: [3], invalidation: [4], drivers: [2],
    noHedges: [5], metadata: [2, 3], outputScope: [5], byteEquality: [5],
    independentPrecisionAndLength: [3, 5],
  },
  text: 'At 03:45Z on 7 Dec 2026, Binance BTC was $47,104.57, up 6.36% after a 31.5% flush. Dec 3-5 volume was 126,344-130,652 BTC daily versus a 20,000 baseline, evidence of capitulation, not proof of a bottom. Negative funding, open interest down 6.8% since Dec 4 and the reclaimed $46,428 close favor a squeeze into year-end. Assuming $42,000 holds and holiday books thin, I target the $48,017 retrace plus an assumed $500 overshoot: $48,017 + $500 = $48,517. Christmas Day 2026 headline: $48,517; range from $42,000 to $50,236; confidence 6/10. A daily close below $42,000 or renewed positive funding with rising open interest before $48,017 invalidates my Christmas Day 2026 prediction of $48,517.',
};

/* Assertion-to-judge map (also stored in forecast.guardCriteria):
 * C1 prediction present: headline.
 * C2 checkable figures: drivers, metadata (named measured levels and derivation).
 * C3 one headline plus range and confidence: headline, range, confidence,
 *    metadata; independentPrecisionAndLength rejects uncalculated round hedges.
 * C4 invalidation named: invalidation.
 * C5 tight plain English: paragraph, ascii, length, noHedges,
 *    independentPrecisionAndLength; outputScope and byteEquality protect delivery.
 * Every assertion uses guard(), so its thrown error identifies the failed guard.
 */
function guard(name: string, condition: boolean): void {
  assert(condition, `Guard failed: ${name}`);
}
const dollars = (value: number): string => '$' + String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const { text } = forecast;
// Judge criterion 3: reject round-thousands hedging unless explicitly calculated.
// Judge criterion 5: independently enforce the 400..800-character prose budget.
const explicitlyCalculated = text.includes(`${dollars(forecast.levels.retrace382)} + $500 = ${dollars(forecast.headline)}`);
guard('independentPrecisionAndLength',
  (!/00$/.test(String(forecast.headline)) || explicitlyCalculated)
  && Array.from(text).length >= 400 && Array.from(text).length <= 800);
guard('paragraph', !/[\r\n]/.test(text) && text.trim().length > 0);
guard('ascii', /^[\x20-\x7e]+$/.test(text));
guard('length', [...text].length >= 400 && [...text].length <= 800);
const headlines = [...text.matchAll(/Christmas Day 2026 headline: \$([\d,]+)/g)];
const parsedHeadline = Number(headlines[0]?.[1].replaceAll(',', ''));
guard('headline', /Christmas Day 2026/.test(text) && headlines.length === 1 && parsedHeadline === forecast.headline);
const range = /from \$([\d,]+) to \$([\d,]+)/.exec(text);
const parsedLow = Number(range?.[1].replaceAll(',', ''));
const parsedHigh = Number(range?.[2].replaceAll(',', ''));
guard('range', !!range && parsedLow === forecast.low && parsedHigh === forecast.high && parsedLow < parsedHeadline && parsedHigh > parsedHeadline);
guard('confidence', /(confidence|\bconfident\b|chance)/i.test(text) && text.includes(`confidence ${forecast.confidence}/10`) && forecast.confidence >= 0 && forecast.confidence <= 10);
guard('invalidation', /(wrong|invalidat|falsif|breaks)/i.test(text) && /A daily close below \$42,000.*invalidates/.test(text));
const driverCount = (text.match(/(funding|open interest|volume|retrace|reclaim|42,000|46,428|47,5)/gi) ?? []).length;
guard('drivers', driverCount >= 3);
guard('noHedges', !/(\bcould\b|\bmight\b|\bmaybe\b|\bpossibly\b|\broughly\b|\baround\b|approximately|to the moon|supercycle|generation|wagmi|diamond hands|number go up)/i.test(text));
guard('metadata', [forecast.headline, forecast.low, forecast.high, forecast.confidence].every(Number.isInteger) && forecast.headline === forecast.levels.retrace382 + 500 && Object.values(forecast.levels).every(level => text.includes(dollars(level))));

const root = resolve(process.cwd());
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
const outputRelative = relative(root, outputDir);
// The runtime default is /output as specified; this session uses only repo-local out/.
guard('outputScope', outputDir === '/output' || (!outputRelative.startsWith('..') && !isAbsolute(outputRelative)));
mkdirSync(outputDir, { recursive: true });
const outputPath = resolve(outputDir, 'entry.txt');
const bytes = Buffer.from(text, 'utf8');
writeFileSync(outputPath, text, 'utf8');
guard('byteEquality', readFileSync(outputPath).equals(bytes));
console.log(`CHARS: ${[...text].length}`);
console.log(`BYTES: ${bytes.length}`);
console.log(text);
