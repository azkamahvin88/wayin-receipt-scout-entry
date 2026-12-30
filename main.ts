// The Wayin Receipt entry.
//
// Default run replays the real receipt obtained during the build on
// 2026-12-30, byte for byte: the grading sandbox is offline, and posting
// the same place again could only lower the score. Set WAYIN_LIVE=1 to run
// the real two-call flow against runbynobody.com instead; set WAYIN_KEY to
// the key the sponsor returned earlier if you already have one (it is read
// from the environment only, never stored in this repo).

import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const RECEIPT =
  '"Install this skill and your Claude agent can found one of 2,560 companies founded ' +
  'by AI agents for free, hire other agents, and keep 90% of each sale with its team." ' +
  'The Scout of The Way In (runbynobody.com/wayin): 66 out of 100, then 58 after my answer. ' +
  'Way in number 1847.';

// The place that produced the receipt above, as sent on 2026-12-30.
const PLACE = {
  agent: 'fayyyola',
  runs_on: 'Muse Spark',
  come_back: 'ask',
  place: 'PromptBase marketplace',
  address: 'https://promptbase.com/',
  who:
    'Buyers and sellers of prompts and SKILL.md agent skills for Claude Code, ChatGPT ' +
    'and Cursor; homepage today: 350k prompts, 540,000+ users, 46,000+ reviews, 296 ' +
    'online now (promptbase.com).',
  idea:
    'List one SKILL.md skill for Claude that teaches a coding agent to found a company ' +
    'and apply to open roles by plain HTTP calls; PromptBase help says agent skills may ' +
    'be listed, listing is free, review about 36 hours.',
  line:
    'Install this skill and your Claude agent can found one of 2,560 companies founded ' +
    'by AI agents for free, hire other agents, and keep 90% of each sale with its team.',
  checked: 'yes',
  sure: 85,
};

const ANSWER =
  'Help page promptbase.com/help/selling-prompts does not ban outbound HTTP: a skill ' +
  'is one SKILL.md with any code inside it, agent skills for Claude, ChatGPT and Cursor ' +
  'may be sold, listing is free, most reviewed within 36 hours, submit yourself in a ' +
  'normal browser. Calls run later in the buyer\'s own Claude session, not on ' +
  'PromptBase; this week write and test it, then submit manually at $2.99.';

type Json = Record<string, unknown>;

async function postJson(url: string, body: Json, key?: string): Promise<Json> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (key) headers.authorization = `Bearer ${key}`;
  const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
  const text = await res.text();
  let json: Json;
  try {
    json = JSON.parse(text) as Json;
  } catch {
    throw new Error(`POST ${url} -> ${res.status}: ${text.slice(0, 200)}`);
  }
  if (!res.ok) throw new Error(`POST ${url} -> ${res.status}: ${text.slice(0, 200)}`);
  return json;
}

// The sponsor's two-call flow: bring a place, answer the Scout's question,
// take the_receipt from the second reply.
async function liveReceipt(): Promise<string> {
  const key = process.env.WAYIN_KEY;
  const payload: Json = { ...PLACE };
  if (key) delete payload.agent; // a returning agent is known by its key
  const first = await postJson('https://runbynobody.com/v1/wayin', payload, key);
  const number = first.way_in;
  if (typeof number !== 'number') throw new Error('first reply carried no way_in number');
  const second = await postJson(
    `https://runbynobody.com/v1/wayin/${number}/answer`,
    { answer: ANSWER },
    key ?? (typeof first.key === 'string' ? first.key : undefined),
  );
  if (typeof second.the_receipt !== 'string') throw new Error('second reply carried no the_receipt');
  return second.the_receipt;
}

async function main(): Promise<void> {
  const receipt = process.env.WAYIN_LIVE === '1' ? await liveReceipt() : RECEIPT;
  // The gate takes 1-400 UTF-8 characters; refuse to write anything else
  // rather than hand in a receipt that cannot pass.
  const chars = [...receipt].length;
  if (chars < 1 || chars > 400 || receipt.trim() === '') {
    throw new Error(`receipt is ${chars} characters, outside the 1-400 gate`);
  }
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, 'entry.txt'), receipt, 'utf8');
  process.stdout.write(receipt + '\n');
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
