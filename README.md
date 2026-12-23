# <img src="icon.svg" alt="" width="34" align="top"> ZabAudioBooker

Turn Markdown, an EPUB or a PDF into a chaptered audiobook, entirely in your
browser. Nothing is installed, nothing is uploaded, and there is no account or
API key. The voice is [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), a
small open model that runs on your own machine.

**🔊 [Listen to a sample](docs/sample.mp3)**: a chapter of
[docs/sample-book.md](docs/sample-book.md), exactly as the app made it.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/main-dark.png">
  <img src="docs/images/main-light.png" alt="The app with a sample book loaded: a drop zone and text box at the top, and voice, speed, format and chapter settings below" width="760">
</picture>

## Quick start

1. **Get it.** Download the project (green **Code** button, **Download ZIP**) and
   unzip it.
2. **Open `zabaudiobooker.html`** in Chrome or Edge. Double-clicking works.
3. **Drop in a file**, or [the sample book](docs/sample-book.md), and click
   **Generate audiobook**. The first run downloads the voice (115 to 350 MB,
   depending on your hardware); after that it works without internet.

New to any of this? **[MANUAL.md](MANUAL.md)** walks through it step by step.

## What you get

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/result-dark.png">
  <img src="docs/images/result-light.png" alt="The results: the complete book and one file per chapter, each with a player and a download link" width="760">
</picture>

One file per chapter plus the complete book, each with a player. Download them one
by one, or the chapters together as a `.zip`.

- **Reads** Markdown, EPUB and PDF. **Writes** MP3, WAV, or M4B with chapter
  markers built in.
- **Understands structure** instead of reading punctuation aloud: links are read as
  their text, tables as "column: value", and code is skipped. You can check the
  exact words before you start.
- **28 English voices**, American and British, with a preview button and adjustable
  speed. (The Kokoro model has other languages too, but the `kokoro-js` package
  this runs on only speaks English.)
- **Batches:** drop several documents and leave it running.
- **Long books** are split into volumes of similar length, cut between chapters.
- **Uses your graphics card** through WebGPU where the browser allows it, and the
  processor otherwise.
- **Remembers your settings**, shows live progress and an estimated size up front,
  and long runs can be cancelled.
- **Installable** as an offline app once served over `http(s)`; see
  [below](#installing-as-an-app).

## Getting started

The whole app is one file, `zabaudiobooker.html`, with no build step. Opening it
from disk is enough. Serving the folder is the more portable route across browsers,
and is needed to install it as an app or to run the
[self-test](selftest.html):

```bash
npx serve .                         # or: python3 -m http.server 8000
# then visit the URL it prints, e.g. http://localhost:8000/zabaudiobooker.html
```

The first run downloads two things and saves both in your browser: the model
weights from Hugging Face (roughly 90 MB at `q8`, up to about 330 MB at `fp32`),
and the speech engine from jsDelivr (about 24 MB: the kokoro-js module, the ONNX
runtime's 21 MB WebAssembly binary, and the MP3 encoder). After that nothing is
downloaded again and generating needs no internet. The one exception is a voice
you haven't used before: each is a 0.5 MB file of its own, fetched and saved the
first time you pick it.

The line under **Generate** shows whether the model *and* the engine are saved on
this device ("works without internet"), warns if your browser won't keep them, and
has a **Clear saved files** button. Nothing can be kept in a private window that is
closed afterwards.

<details>
<summary>How the files are saved, and why the page does it itself</summary>

The page keeps the engine in the same store as the model (Cache Storage, or
IndexedDB where that isn't allowed), because the browser's own HTTP cache doesn't
promise to keep CDN files. Unlike a service worker, this also works when the file is
opened by double-click. It loads kokoro-js from the package's own single-file
browser build (`dist/kokoro.web.js`) rather than jsDelivr's `+esm` bundling, which
is a graph of several modules resolved to whatever is newest and can't be saved and
reloaded. The old route remains as a fallback, and the page warns you if it ever has
to use it, because that route can't work offline.

The model library also saves to Cache Storage, but treats that as best-effort: if
the browser refuses to open it (some `file://` pages, private windows, iframes) it
carries on uncached without a word, and a cache hit looks identical to a download in
the progress text. The page therefore wraps that cache itself, falls back to
IndexedDB when it doesn't work, and says what happened: "from this device's saved
copy" or "Downloading … (first run only)". It also asks the browser for persistent
storage, so the copy isn't evicted when disk space runs low.

</details>

Use Chrome or Edge if you have the choice — they have the best support for what
this relies on. Safari and Firefox may work but are less tested.

### Requirements

A current browser and, on first run only, network access to `cdn.jsdelivr.net`
(for [kokoro-js](https://www.npmjs.com/package/kokoro-js), its WebAssembly
runtime, and the MP3 encoder) and `huggingface.co` (for the weights); all of
that is saved on the first run, so later runs need none. The two optional
readers are the exception: opening a PDF loads pdf.js, and opening an EPUB
loads the unzip library, from the CDN when first used — those are **not** saved
yet, so importing a PDF or EPUB needs internet (generating from text you
already have in the box does not). Audio is held in memory while it is generated, so a very long
book on a low-memory machine is better done a few chapters at a time — or
lower **Max chunk length** (see Output below) so no single piece gets too
large regardless of how the document is split into chapters.

WASM/CPU synthesis runs in a Web Worker so the tab stays responsive during a
long run; this needs nothing beyond ordinary Worker support, which every
current browser has. WebGPU synthesis runs directly on the main thread
instead — it's fast enough that briefly blocking the tab is a fair trade,
and it sidesteps browsers where a page can get a WebGPU adapter on the main
thread but not from inside a worker.

## Voices

A few good starting points (full list on the
[model card](https://huggingface.co/hexgrad/Kokoro-82M)):

| Voice id | Description |
| --- | --- |
| `af_heart`, `af_bella`, `af_nicole` | American female |
| `am_michael`, `am_adam` | American male |
| `bf_emma`, `bf_isabella` | British female |
| `bm_george`, `bm_lewis` | British male |

Click **▶ Preview** next to the voice picker to hear a short sample line in
whichever voice and speed are currently selected, before committing to a
full book. The first preview pays the same one-time model download as
generating; after that it's quick.

## What it does with Markdown

The point is that it *understands* Markdown rather than reading the punctuation
out loud. A naive text-to-speech tool given a `.md` file says "hash hash
Introduction"; here the document is parsed into blocks first:

| Markdown | Spoken as |
| --- | --- |
| Headings | The title text, with a pause — and the chapter split point |
| Links | The link text; the URL is dropped |
| Images | The alt text |
| Fenced code | Skipped — or announced, or read aloud, your choice |
| Inline code | Read normally, so `af_heart` stays intact |
| Lists | One sentence per item; ordered lists can be numbered aloud |
| Tables | Flattened row-wise to "header: value", or skipped |
| Blockquotes | Read as ordinary prose |
| Bare URLs, footnotes (marker and definition), YAML front matter, HTML tags, emoji | Removed |

Use the *Preview the text that will be spoken* panel to see exactly what the
model will receive before you commit to a long run. This is the sample book's
second chapter, which has a numbered list, a link and a table in it:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/spoken-dark.png">
  <img src="docs/images/spoken-light.png" alt="The spoken text of a chapter: the list is numbered, the link is just its text, and each table row is read as column, colon, value" width="760">
</picture>

## EPUBs

Drop a `.epub` and it goes through the same box as Markdown and PDF: unpacked,
converted to Markdown, and left in the text area for you to check before
generating. Unlike a PDF, an EPUB carries real structure — its own chapter
files in reading order (the spine) and usually a table of contents — so the
conversion is far more reliable than PDF's geometry-guessing:

- Chapters are read in spine order; a spine entry marked `linear="no"`
  (typically an ad or alternate page) is skipped, matching what a normal
  reading app shows by default.
- Chapter titles come from the book's own table of contents (`nav.xhtml` in
  EPUB3, `toc.ncx` in EPUB2) when present, falling back to each chapter's own
  heading, then to "Chapter N".
- A cover page that's just an image contributes no readable text and is
  folded into the chapter after it, the same way a PDF title page is.
- Headings, links, lists, tables, blockquotes and code blocks all convert to
  the same Markdown syntax the hand-written parser above already understands,
  so every Section 2 setting (code handling, table handling, list numbering)
  applies identically regardless of source format.

Unzipping an EPUB is the one place this app reaches for a small CDN library
([fflate](https://github.com/101arrowz/fflate)) rather than hand-rolling
DEFLATE decompression itself — the same trade-off already made for MP3
encoding and PDF parsing.

## PDFs

Drop a `.pdf` on the same box and it is converted to Markdown first, into the
text area, where you can read and correct it before generating anything. A PDF
carries no structure, only positioned glyphs, so the conversion is inference and
it will sometimes be wrong. That is exactly why the Markdown is left in front of
you rather than sent straight to the voice.

What it strips, none of which you want read aloud:

| Removed | How it is recognised |
| --- | --- |
| Running heads and feet | First or last line on a page, detached from the text block, recurring across a quarter of the pages |
| Download stamps | Rotated text, which in a book is never content |
| Page numbers | Bare numerals in the margin bands, arabic or roman |
| Footnote markers | Small glyphs riding above the baseline, digits or `* † ‡ § ¶` |
| Footnote text | Small print sitting below the last full-size line on its page |
| Index and contents pages | Pages mostly made of "entry, 12, 45" lines or dot leaders |
| Tables of figures | Two or more consecutive lines that are mostly numbers (you are told how many) |
| Pull quotes | Text a little larger than the body, set across the gutter of a two-column page (you are told) |
| Hidden metadata | Text set at a third of the body size or less, or placed off the page |
| Unreadable glyphs | Private-use codepoints the file gives no mapping for, once digits have been recovered (see below) |

A title page that sets the title, subtitle and byline in different sizes can
still come out as several short headings rather than one clean block. Rather
than shipping each as its own few-second file, any section under about 20 words
is folded into the next substantial one, or the previous one if it's the last
thing in the document. Nothing is dropped; a title page just becomes a short
preamble spoken before chapter one instead of five separate tracks. The same
rule applies to ordinary Markdown — two headings with nothing meaningful
between them merge the same way.

It also reflows wrapped lines back into paragraphs, rejoins words broken across
a line by a hyphen, and promotes larger type to headings, which then feed the
chapter splitter for free.

**Reading order.** A two-column page is read one column at a time: the gutter
is found as a vertical strip no body text crosses, and a title or caption
running across both columns splits the page into bands, each read left column
then right. A boxed sidebar beside full-width text is found the same way over
just the stretch of page it occupies, and read on its own instead of line by
line between the body's.

**Paragraphs.** A line only ends its paragraph if it stops short (the next
line's first word would have fitted), if a gap opens, or if the next line is
indented the way a paragraph's first line is. Every other line break is a wrap,
however the lines are set: a hanging indent, an indented block, a bullet list
(each bullet becomes one Markdown list item), the short lines wrapped round a
drop cap or a box. This matters more than it looks, because the voice puts a
full stop on every paragraph, so a paragraph broken mid-sentence is heard as
two sentences.

**Headings.** Many documents set headings in bold at body size, so the font's
own name is read (`TimesNewRomanPS-BoldMT`), and a bold line set apart above
and below becomes a heading. Larger type only counts as a heading size if it is
rare in the document, which keeps an OCR scan whose body wobbles between sizes
from turning every paragraph into a chapter. A heading broken over two lines
is joined back into one.

**Hyphens.** A word broken at the line end is joined (`sustain-` + `ment`), but
a compound keeps its hyphen when the document shows it unbroken elsewhere
(`decision-making`), when the first half is a prefix like `multi-` or `non-`,
or when both halves are words the document uses on their own.

**Drop caps.** A first letter set several lines tall is put back on the front
of its word, so "he inaugural" is read as "The inaugural".

Some older typesetting maps ligature glyphs onto `ª` and `º`, so "financial"
arrives as "ªnancial" and a voice reads gibberish. That is repaired, but only
on the document's own evidence: the glyph has to be used inside words and never
sit against a digit, so a Spanish or Portuguese ordinal like `1ª` is untouched.

Journal PDFs have two more habits worth naming, because both are silent
failures — the text looks fine until you notice what is missing.

**Digits in the private use area.** Some typesetters embed a subset font whose
digit glyphs are named `uniF643`–`uniF64C` and ship no `ToUnicode` map with it.
There is then nothing to translate them into, so every number in the document —
dates, page ranges, "Resolution 1325" — arrives as unassigned private-use
codepoints: invisible on screen, silent in the audio, and invisible to every
rule above that looks for a digit, which is how a running head with a page
number stuck to it used to walk straight past the furniture filter. The mapping
is recovered from the document itself: a digit subset is a block of exactly ten
consecutive codepoints, and the page numbers then have to decode to a series
that climbs by one a page. If they don't, nothing is guessed — the glyphs are
dropped and you are told how many, so you know to look. (A document too short to
use all ten digits gets no mapping either, for the same reason.)

**Fonts that store glyph numbers.** Some old Windows print-to-PDF files embed
fonts (named `MSTT…`) with no character map, so each letter arrives as its glyph
number, a fixed distance below the real character: "The" comes out as `7KH`, and
the space between words is a control code. A font whose text is full of one
control code where spaces belong is shifted back by that distance, and the
message under the box says so.

**Running heads several lines deep.** A manual that repeats its title, author
and web address at the top of every page puts the last of those lines below the
usual margin band. Up to three lines set close together from the very top or
bottom edge are also treated as furniture once the same line sits at the same
height on several pages.

**Ragged-right text.** A short line normally closes its paragraph, but in
text set ragged-right the layout program balances line lengths and breaks a
line early even when the next word would fit. So a line that stops short
mid-sentence (no closing stop, and the next line starting in lower case) and
still runs most of the way across carries on into the next. A word list's
short lines stay apart.

**Body size and note numbers.** The body size is the size that carries the most
text. Taking the median instead went wrong on a report whose pages of small
endnotes held nearly as much text as its body. A superscript note number
raised a little further than usual no longer becomes a line of its own between
two halves of a sentence. A running head sitting under a stamped page number
is recognised, and a closing heading with nothing under it (an endnotes page
whose notes were all set aside) is dropped.

**Web pages and office files.** A web page printed to PDF grows the line box
round a raised note number, so the gap below it looks like a paragraph break;
where the sentence plainly carries on, it runs on. Bullets that Word sets in the
Symbol or Wingdings font arrive as private-use codes and are turned back into
bullets, so the list reads as a list; other dingbats (an end-of-article mark)
are dropped quietly, and Adobe's private-use copyright and trademark signs are
read as themselves. When reading aloud, bracketed links, a broken HTML tag shown
as text, an embedded video's "Watch on" label and empty brackets are left out,
and a quotation that ends a paragraph gets no extra full stop.

**Letterspaced small caps.** Running heads and section headings are often set
`I N T R O D U C T I O N`, and those spaces are really in the PDF's text, not an
artefact of the geometry — read aloud it is twelve letter names. A line whose
words are nearly all one letter long is rejoined into words. The judgement is
made per line rather than per word, because a letterspaced `O N` is
indistinguishable from an ordinary short word on its own.

### The layout model (optional, off by default)

Tick **Use the layout model for PDFs** under the drop box and each PDF page is
also drawn as a picture and shown to
[PP-DocLayoutV3](https://huggingface.co/PaddlePaddle/PP-DocLayoutV3_onnx), an
Apache-2.0 layout detector, run in the browser with
[onnxruntime-web](https://onnxruntime.ai/). It marks each block on the page as
body text, a title, a running head or foot, a page number, a footnote, a figure
or chart, an equation, a table of contents or a reference list. The converter
then reads only the body text and titles, block by block in column order, and
tells you under the box what it left out (reference list, text inside figures,
displayed equations, a table of contents). Untick it to have a reference list
read.

The first PDF downloads the model once, about 125 MB from Hugging Face, and
keeps it in the browser's cache storage; **Remove saved model** deletes it.
It is slower: on an ordinary laptop processor expect several seconds a page
(about 8 seconds a page was measured on a server processor running one
thread). A browser with WebGPU uses the graphics card instead, which should be
much faster, but that path has not been tested. If the model cannot be
downloaded or stops working partway, the message under the box says so and the
rest of the PDF is read by the usual rules.

On the ten test documents it cut paragraphs broken mid-sentence from 83 to 18,
read a three-column journal page in order, and dropped running heads and
figure labels the rules alone kept. With the box unticked the output is
exactly what it was before.

Limits worth knowing. Without the layout model, three or more columns, and
pages where text flows round a figure, can still come out in the wrong order,
equations, figure labels and captions read poorly, and a References section is
read in full. With it, a figure caption is sometimes left out with the figure,
and an acronym list set in two columns is read as one run-on paragraph. A line set in
small caps is put back into ordinary case, which can leave a proper noun in
lower case ("Silence is not golden: motivating Employee voice"). A scanned PDF has no text
layer at all; that is detected and refused with an explanation rather than
producing silence. For anything pathological, run it through
[Marker](https://github.com/datalab-to/marker),
[MinerU](https://github.com/opendatalab/MinerU) or
[Docling](https://github.com/docling-project/docling), which are far stronger
converters, and drop the Markdown they give you in here.

Opened from the filesystem, the PDF reader falls back to running on the main
thread, which is slower and freezes the page while it works. Serving the folder
avoids that.

## Output

Pick a heading level to split on and you get one file per chapter plus a
combined file for the whole book, each with an inline player and a download
link. MP3 (128 kbps) keeps an audiobook to a sensible size; WAV is 24 kHz mono
PCM and runs about 170 MB per hour, so prefer MP3 for anything long.

**Max chunk length** caps how long any single piece handed to the model can
be, independent of chapter splitting — a chapter (or, with "Don't split," the
whole book) estimated to run past this many minutes is generated in several
pieces, so no one synthesis call gets large enough to make the worker sit there
with no progress for a long stretch. Cuts land on a paragraph break wherever one
exists; only a single paragraph that alone exceeds the limit falls back to a
sentence break. The pieces are joined again before saving, so this never changes
which files you get. Set it to 0 to turn the cap off. Defaults to 10 minutes,
and — like the other settings — it's remembered between visits.

**Max file length** keeps a long book from becoming one enormous file: ten hours
would be 576 MB as MP3, and three times that as WAV or M4B. It works the same for
all three formats:

- A book longer than this is saved as volumes ("Volume 1 of 5") instead of one
  complete file: as few as will do, and as even in length as the chapters allow.
- Volumes are cut between chapters. Only a chapter that is over the limit by
  itself is cut inside, at a paragraph where possible, and both its own file and
  the volumes then come in parts.
- If no two chapters fit in a volume together you get just the chapter files,
  since the volumes would be the same files again.

Defaults to 2 hours; 0 means no limit.

**M4B** produces a single file (or volumes, for a long book) with real, seekable chapter markers built in —
the format most audiobook and podcast apps expect — instead of a folder of
separate tracks. The trade-off: there's no AAC encoder here, so an M4B is
uncompressed 16-bit PCM under the hood, the same size as WAV. Pick it when
having one file with chapters matters more than file size; pick MP3 when size
matters more. Because the whole point of M4B is chapters embedded in one
file, it never produces separate per-chapter files the way MP3/WAV do. A volume
has the markers of the chapters in it.

Once generation finishes, **Download every file** fires off a browser
download for each track in turn. **Download chapters as .zip** bundles the
chapter files into one `.zip`, without the complete book or its volumes, which
are the same audio over again; for a book without chapter files (an M4B, or one
that isn't split) the button says **Download as .zip**, and the complete book or
its volumes are what goes in.
The zip is written client-side with no library: the audio is already MP3,
WAV or M4B, so there is nothing to gain from recompressing it, and a plain
uncompressed (STORE) archive needs only a small amount of bookkeeping.

Progress is reported as audio produced, elapsed time, and a live RTF figure:

```
audio=42.3s  elapsed=2.1s  RTF=0.05x
```

(`RTF=0.05x` ≈ 20× faster than real-time.) Long runs can be cancelled mid-way.

### Batch mode

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/batch-dark.png">
  <img src="docs/images/batch-light.png" alt="Three documents queued: a Markdown file, an EPUB and a PDF, each marked Ready" width="760">
</picture>

Drop (or pick) more than one file at once — any mix of `.md`, `.epub` and
`.pdf` — and a queue appears above the text box instead of loading straight
into it. Click a queued item to review or fix its converted text before
generating, same as with a single PDF or EPUB; remove one with its `×`; drop
more in later to add to the queue.

**Generate N audiobooks** then walks the queue in order, using whatever
voice, speed and format are currently set in Section 2 for all of them. Each
book's tracks appear under their own heading, and the already-loaded model
carries over from one book to the next rather than reloading — only the
first book in a run pays for the model download. **Download every file** and
the `.zip` button cover the whole batch; the zip nests each book's
chapter files under their own folder.

A single file with nothing already queued goes straight into the text box, with no
queue.

## Performance

With WebGPU, Kokoro typically runs many times faster than real-time — a
fraction of a minute of GPU time per minute of audio. WebGPU runs directly on
the main thread precisely because it's this fast: the tab is briefly
unresponsive while it works, rather than sitting in a background worker,
which on some browsers can't get a WebGPU adapter even when the main thread
can. On WASM/CPU expect somewhere between real time and three times
slower: a single server core took about 2.4 minutes for each minute of audio.
That is slow enough that it runs in a background worker instead, keeping the
tab responsive.

## Installing as an app

Served over `http(s)` (not opened straight from disk — see
[Getting started](#getting-started)), the page registers a small service
worker that caches the app shell itself: the page, its manifest and its icon.
A current browser will then offer to install it (an icon in the address bar,
or a browser menu item — "Install ZabAudioBooker" / "Add to Home Screen"),
after which it opens in its own window with no address bar, works with no
network at all, and keeps working across a restart.

This covers the *app* only: the page, its manifest and its icon. The Kokoro
weights and the speech engine are separate, much larger downloads the first
time you actually generate something, and the page saves them itself as
described above — the same way whether it is opened as a file or served — so
nothing in the service worker is needed for them.

## Project layout

```
.
├── zabaudiobooker.html       # the whole app: Markdown/EPUB/PDF -> audiobook
├── selftest.html             # one-click automated smoke test of the app above
├── zabaudiobooker.webmanifest # app metadata, for "install as an app"
├── sw.js                     # service worker: caches the app shell offline
├── icon.svg                  # app icon
├── MANUAL.md                 # step-by-step guide
├── TESTING.md                # test checklist and feedback template
├── CHANGELOG.md              # what changed in each release
├── docs/                     # sample book, sample audio, screenshots
├── README.md
├── LICENSE
└── .gitignore
```

## Testing and feedback

**[selftest.html](selftest.html)** is a one-click automated test of the app that only
pauses when it needs a human ear or a real player. **[TESTING.md](TESTING.md)** is a
checklist for trying it on real books, what has and hasn't been tested, and how to
report what breaks.

## License

The code in this repository is [MIT-licensed](LICENSE). The Kokoro-82M weights it
downloads are Apache-2.0 (see the Hugging Face model card for details).
