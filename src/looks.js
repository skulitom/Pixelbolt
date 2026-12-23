// The looks taken of an animation's drafts, as the CLI keeps them: in the look images themselves. A look beside
// others (inspect --beside --out) writes into its PNG what it showed, { name, drafts }: the animation's name and the
// drafts of it looked at so far, this one last, each by its key (draftKey in actions.js). It is a tEXt chunk right
// after the header, so the looks of a folder are read from the first HEAD bytes of each PNG there (looksIn) and
// nothing else is written to keep count; the next look, and the render, count drafts by them (`looks` in
// actions.js). An image written over an earlier one carries what that one said, since it was read first.
// What must stay true: the image stays a PNG any reader opens, with the pixels it had; and a PNG that carries no
// such chunk, or a file that is cut short, damaged or unreadable, says nothing. It is a count, never a reason to
// refuse an image or a look. A painted picture's drafts aren't counted: a comparison of it is noted with no drafts,
// and earlierDrafts names the numbered files to compare it with. A round's comparison (one version beside the one
// before it, at its own size too) also notes that version as `round` and its own file as `of`. The MCP server keeps the same count in its store
// (mcp.js), where it has no folder. What a painted picture's maker is told is worded here for both.
import { readdir, open, readFile } from 'node:fs/promises';
import path from 'node:path';
import { chunk, crc32 } from './png.js';

const KEYWORD = 'pixelbolt-look', SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), AFTER_HEADER = 33, HEAD = 4096, FILES = 4096, DRAFT_FILES = 32;

// The PNG with what its look showed. One too long to be read back from the head of the file is left out.
export function embedLook(png, look) {
  const text = JSON.stringify({ name: look.name, drafts: look.drafts, ...(look.round !== undefined && { round: look.round }), ...(look.of !== undefined && { of: look.of }) }).replace(/[^\x20-\x7e]/g, each => `\\u${each.charCodeAt(0).toString(16).padStart(4, '0')}`);
  const note = chunk('tEXt', Buffer.from(`${KEYWORD}\0${text}`, 'latin1'));
  return png.length < AFTER_HEADER || AFTER_HEADER + note.length > HEAD ? png : Buffer.concat([png.subarray(0, AFTER_HEADER), note, png.subarray(AFTER_HEADER)]);
}

// What the head of a PNG says its look showed, or null.
export function lookOf(head) {
  if (!Buffer.isBuffer(head) || head.length < AFTER_HEADER + 12 || !head.subarray(0, 8).equals(SIGNATURE)) return null;
  const length = head.readUInt32BE(AFTER_HEADER), end = AFTER_HEADER + 8 + length;
  if (head.toString('latin1', AFTER_HEADER + 4, AFTER_HEADER + 8) !== 'tEXt' || end + 4 > head.length) return null;
  if (head.toString('latin1', AFTER_HEADER + 8, AFTER_HEADER + 9 + KEYWORD.length) !== `${KEYWORD}\0` || crc32(head.subarray(AFTER_HEADER + 4, end)) !== head.readUInt32BE(end)) return null;
  try {
    const look = JSON.parse(head.toString('latin1', AFTER_HEADER + 9 + KEYWORD.length, end));
    return look !== null && typeof look === 'object' && typeof look.name === 'string' && Array.isArray(look.drafts) && look.drafts.every(key => typeof key === 'string' && /^[a-f0-9]{18}$/.test(key)) ? { name: look.name, drafts: look.drafts, ...(typeof look.round === 'string' && { round: look.round }), ...(typeof look.of === 'string' && { of: look.of }) } : null;
  } catch { return null; }
}

// Every look the PNGs of these folders carry, 4,096 files a folder at most, in the order of their names.
export async function looksIn(folders) {
  const found = [], head = Buffer.alloc(HEAD);
  for (const folder of new Set(folders.map(each => path.resolve(each)))) {
    const names = (await readdir(folder).catch(() => [])).filter(name => /\.png$/i.test(name)).sort().slice(0, FILES);
    for (const name of names) {
      let handle;
      try {
        handle = await open(path.join(folder, name), 'r');
        const { bytesRead } = await handle.read(head, 0, HEAD, 0), look = lookOf(Buffer.from(head.subarray(0, bytesRead)));
        if (look) found.push(look);
      } catch { /* says nothing */ } finally { await handle?.close().catch(() => {}); }
    }
  }
  return found;
}

// What a picture or character is told before it is handed over, given the calls as the interface makes them: rounds
// that each draw its worst spots again, and where it moves (`moves`) one on its movement alone, between the two. Each
// ends in a comparison at its own size, by which the round is counted, and the first is held against a draft from
// halfway back as well, since a late fix often loses something else.
// It is said once a picture is rendered, and not sooner: said from the look at a fourth draft on, the rounds were
// finished by seven artists of eight, but in place of drafts (the same requests got 10 versions where they had
// 16, and 14 where they had 26), and those pictures lost 18 blind votes of 24.
// The round on movement gives a breath's size and shape because artists given only the other faults mended jaws, drool
// and smoke and left a "heavily breathing" rat 115 pixels tall bobbing 3 as one block. On seven animations (rats,
// herons, portraits) these words won 18 votes of 21 against those and 19 against no round. Only birds and beasts are
// told to shift as they walk: a person's rocking chest lost 23 votes of 30.
export const moves = project => !project.stills && Object.values(project.animations ?? {}).some(animation => animation.frames.length > 1);
const roundsOf = moving => moving ? ['draw', 'move', 'draw'] : ['draw', 'draw'];
export const roundsNext = (done, version, compare, moving = false) => {
  const rounds = roundsOf(moving), left = rounds.length - done;
  if (left <= 0) return undefined;
  const head = done ? `Not finished: ${left === 1 ? 'one round is' : 'two rounds are'} left.` : `Not finished: ${left === 2 ? 'two' : 'three'} rounds are left before it is handed over (on finished pictures the first won 30 blind votes of 30).`;
  const work = rounds[done] === 'move'
    ? `This one is for how it moves alone: look at its frames enlarged in the order they play, name the worst two or three things in the movement and mend those in a new version (${version}), leaving the drawing as it is. The commonest is a body that stays still while smoke, sparkles or eyes move: count how many pixels its outline moves. A breath is seen from about 3 in every 100 pixels of the figure's height, a heavy one from 6, and it is a swell, not a bob of the whole: chest and back grow outward and up, the shoulders ride on them, the head follows a frame or two late, the belly gives the other way, the feet stay. A bird or beast that walks works its neck and shifts its weight with each step, smoothly. Then a part that jumps with nothing between, a gesture the body takes no part in, a loose thing that stops dead: draw the frames between, let the body start and what is loose (never a walker's head) follow late and settle. What has no body (an interface, a building, a sky) rightly stays still for the most part: give the few things that move enough frames each, and each its own beat.`
    : `Look at it enlarged and at its own size, name the worst two or three things in it and draw those again in a new version (${version}), not a pixel here and there, adding nothing new and leaving the rest as it is.`;
  return `${head} ${work} Then ${compare}, and put back whatever got worse${done ? '' : ' or was better in the older draft'}. ${left === 1 ? 'After that, render it and hand it over.' : 'The reply gives the next round.'}`;
};

// The same for a version drawn after the last round and not compared yet: it is asked for that comparison and not for
// the round once more, which an artist who rendered first took for a second round of the same.
export const roundUncounted = (done, compare, moving = false) => {
  const left = roundsOf(moving).length - done;
  return left <= 0 ? undefined : `Not finished: this version is not compared with the one before it yet, and the comparison is what counts its round. Now ${compare}, and put back whatever got worse. ${left === 1 ? 'After that, hand it over.' : 'The reply gives the next round.'}`;
};

// Two earlier drafts of a recipe or source, by its file's name: beside `dragon-7.json` or `final.json`, the last
// numbered file before it that says something else, and the one halfway back. A draft carries the name the recipe has
// inside, so another sprite's files are none. Null where there are not two.
// Unnumbered, it is held against the numbered files of its own folder and ending with one name, the most of them.
export async function earlierDrafts(file) {
  const folder = path.dirname(path.resolve(file)), parse = name => /^(.*?)(\d+)((?:\.[a-z]+)*\.json)$/i.exec(name), base = path.basename(file), own = parse(base);
  const ending = own ? own[3] : /((?:\.poses)?\.json)$/i.exec(base)?.[1];
  const groups = new Map();
  for (const name of (await readdir(folder).catch(() => [])).slice(0, FILES)) {
    const at = parse(name);
    if (!at || at[3] !== ending || own && (at[1] !== own[1] || Number(at[2]) >= Number(own[2]))) continue;
    if (!groups.has(at[1])) groups.set(at[1], []);
    groups.get(at[1]).push({ name, number: Number(at[2]) });
  }
  const numbered = [...groups.values()].sort((a, b) => b.length - a.length)[0]?.sort((a, b) => a.number - b.number).slice(-DRAFT_FILES) ?? [];
  if (numbered.length < 2) return null;
  const read = name => readFile(path.join(folder, name), 'utf8').catch(() => null), named = text => { try { return JSON.parse(text).name; } catch { return undefined; } };
  const now = await read(base), name = named(now), drafts = [];
  for (const each of numbered) { const text = await read(each.name); if (text !== null && text !== now && named(text) === name) drafts.push(each); }
  return drafts.length < 2 ? null : [drafts.at(-1).name, drafts[Math.floor((drafts.length - 1) / 2)].name].map(name => path.join(folder, name));
}
