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
// before it, at its own size too) also notes that version as `round`. The MCP server keeps the same count in its store
// (mcp.js), where it has no folder. What a painted picture's maker is told is worded here for both.
import { readdir, open, readFile } from 'node:fs/promises';
import path from 'node:path';
import { chunk, crc32 } from './png.js';

const KEYWORD = 'pixelbolt-look', SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), AFTER_HEADER = 33, HEAD = 4096, FILES = 4096, DRAFT_FILES = 32;

// The PNG with what its look showed. One too long to be read back from the head of the file is left out.
export function embedLook(png, look) {
  const text = JSON.stringify({ name: look.name, drafts: look.drafts, ...(look.round !== undefined && { round: look.round }) }).replace(/[^\x20-\x7e]/g, each => `\\u${each.charCodeAt(0).toString(16).padStart(4, '0')}`);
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
    return look !== null && typeof look === 'object' && typeof look.name === 'string' && Array.isArray(look.drafts) && look.drafts.every(key => typeof key === 'string' && /^[a-f0-9]{18}$/.test(key)) ? { name: look.name, drafts: look.drafts, ...(typeof look.round === 'string' && { round: look.round }) } : null;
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

// What a painted picture or character is told before it is handed over, given the calls as the interface makes them:
// first to look at it beside two earlier drafts, then to draw its worst spots again, in ROUNDS rounds, and where it
// moves (`moves`), a last round on its movement alone.
export const ROUNDS = 2;
export const compareNext = compare => `Before you hand it over, look at it beside two of its earlier drafts, since a late fix often loses something else: ${compare}. Go area by area and copy back the shapes or rows that were better.`;
export const moves = project => !project.stills && Object.values(project.animations ?? {}).some(animation => animation.frames.length > 1);
export const roundsNext = (done, version, compare, moving = false) => done >= ROUNDS ? moving && done === ROUNDS ? `One last round, for how it moves alone: look at its frames enlarged in the order they play, name the worst two or three things in the movement (a part that jumps with nothing between, a gesture the body takes no part in, a loose thing that stops dead) and mend those in a new version (${version}): draw the frames between, let the body start and what is loose (never a walker's head) follow a frame late and settle, leaving the drawing as it is and the calm parts calm. Then ${compare}, and put back whatever got worse. After that, hand it over.` : undefined : `${done ? 'One round more, the same way.' : 'Before you hand it over, two rounds more.'} Look at it enlarged and at its own size, name the worst two or three things in it and draw those again in a new version (${version}), not a pixel here and there, adding nothing new and leaving the rest as it is. Then ${compare}, and put back whatever got worse.${done ? moving ? '' : ' After that, hand it over.' : ' Then once more from there. On finished pictures each round won 25 blind votes of 30 or more.'}`;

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
