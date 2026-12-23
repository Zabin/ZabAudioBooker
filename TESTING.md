# Testing ZabAudioBooker & sending feedback

This is a checklist for putting ZabAudioBooker through its paces, and
a template for reporting what you find.

Everything here refers to `zabaudiobooker.html`. See
[MANUAL.md](MANUAL.md) if you have not opened it yet.

**Start with [selftest.html](selftest.html).** Open it (served, not `file://`
— see [MANUAL.md](MANUAL.md#serving-the-folder)) and click **▶ Run
self-test**. It drives the real app end to end and checks everything a
machine can check on its own — the Markdown/EPUB/PDF pipelines, the WAV/M4B/
zip encoders, settings persistence, and a real generated audiobook — and
only stops to ask you something when the answer genuinely needs a human ear
or a real player, explaining why at each step. It finishes with a copyable
report. It is a fast smoke test, not a replacement for the walkthrough
below — run it first to catch anything obviously broken, then work through
this checklist for the things only a human doing the whole workflow can
judge.

---

## Why this needs your testing

The automated tests cover the parts that can run without a network connection:
108 assertions in `selftest.html` over Markdown parsing, chapter splitting and
max-chunk-length splitting, PDF and EPUB conversion, the WAV encoder, error
handling and the interface. Those all pass.

The PDF path is different, and worth saying so plainly: it **was** tested
end-to-end here. Real PDFs were generated with running heads, folios,
superscript references, footnote blocks and an index, converted, and asserted
against — and the private-use digit recovery and letterspaced-small-caps
rejoining were both written against a real Cambridge University Press journal
article and checked through the actual app. The reading-order, paragraph and
heading rules were then tuned against ten real documents (Space Force doctrine
publications, a two-page-spread capstone document, two journal articles and an
OCR'd book chapter), then checked on four more (two workshop manuals with
three-line running heads, a book in a glyph-number font, and a long French
course module) and sixteen more (policy reports, think-tank papers, journal
articles, book chapters and a course calendar) and eight more (Arctic policy
papers, some of them web pages printed to PDF), by counting paragraphs that break mid-sentence and
comparing the words kept against a second extractor. Those documents are not in
this repository; the `pdf-layout` self-test step holds synthetic pages with the
same layouts. What that does not cover is real books at large, which are
messier than any handful of documents or a fixture I wrote myself.

The optional layout model was run over the same ten documents with
onnxruntime in Node, the model's regions cached, and the output compared with
the rules alone (paragraphs broken mid-sentence: 83 down to 18). With the
switch off the output was checked to be byte-for-byte what it was before. The
`pdf-layout-model` self-test step feeds synthetic pages the regions the model
would return, so it runs without the download. What has not been tried is the
model in a real browser: the download, the cache, and WebGPU.

If numbers go missing from a converted PDF, that is the private-use case: check
the message under the text box, which says how many glyphs could not be read.

**The real voice has been run too**, on the processor at `q8`. The machine this is
built on cannot reach `huggingface.co`, so it used a copy of the model published
elsewhere whose size and checksum match the original.
[docs/sample-book.md](docs/sample-book.md) was generated as MP3, as WAV in 13
pieces and as M4B volumes, and a speech recogniser then wrote down what it heard:
the words of the book, in order, with nothing lost or repeated at the joins. The
other browser tests use a tiny stand-in for the model that hums instead of
speaking. Whether it *sounds* good still needs a human ear.

Specifically unverified:

- The real download from Hugging Face, the larger precisions (`fp32`, `fp16`, `q4`),
  and voices other than `af_heart` and `bm_george`.
- Whether WebGPU is actually used when it should be. On some machines a page
  can get a WebGPU adapter and a Web Worker can't, which once made every run
  silently drop to CPU speed. So WebGPU never goes through the worker:
  `pickBackend()` asks for an adapter on the page itself, and
  `startSynthesis()` runs WebGPU jobs right there and WASM jobs in the
  worker. With no adapter the run goes straight to WASM and says so. With an
  adapter that can't run the model, the same job is sent again to a new
  worker on WASM, and the rest of a batch goes there too, at the precision
  that worked. All of these, and cancelling in the middle of each, were
  checked in a real headless browser with a pretend adapter. What isn't
  tested is a real graphics card: the development sandbox has none.
- Whether the worker still crashes at all now that its real cause is
  fixed. A report of "worker crashed" turned out to have nothing to do
  with short text (an earlier guess, made before the console output was
  available) — it was Chrome flatly refusing to create a *module* worker
  from a blob: URL when the page itself is opened via `file://`
  ("Refused to cross-origin redirects of the top-level worker script"),
  which broke generation and preview for anyone using the app the way
  MANUAL.md tells them to: double-click the file. Fixed by using a
  classic worker instead (the source never used static import/export
  anyway, only dynamic import(), which works the same in either kind).
  Confirmed directly: the exact same scenario that crashed before —
  generate() over `file://` — now completes with zero console errors.
  While investigating, two more bugs turned up in the surrounding error
  handling and were fixed too: a crashed worker silently stayed dead for
  every later attempt, and a preview failure of any kind (not just a
  crash) left the Preview button stuck on "Loading…" forever with no
  message at all. All three fixes are unit- and browser-tested, and
  the real model has since run to completion under `file://` in Chromium.
  Other browsers are untested.
- Whether an M4B file shows chapters in real audiobook apps and hardware
  players. `ffprobe` reads the audio, both chapter titles and their times
  correctly. But the file carries uncompressed PCM rather than AAC (no encoder
  is embedded here), so some strict "audiobook-only" apps may refuse it even
  though general players (VLC, mpv, QuickTime) should not.
- Whether a real-world EPUB — as opposed to the hand-built ones used for
  testing — converts sensibly. The container/OPF/spine/toc parsing is
  tested; a book from an actual retailer, with whatever quirks real
  publishing pipelines introduce, is not.
- Whether "install as an app" actually offers/works across browsers — it was
  confirmed to register, activate and cache the shell, not that the browser's
  own install prompt appears and behaves as expected.
- Anything about how it feels to use on a real book.

---

## The test run

Work top to bottom; the early ones are the ones that matter.

### 1. It loads and does the first thing

- [ ] Double-click `zabaudiobooker.html`. The page appears, with no red box.
- [ ] Paste in a few sentences of plain text. The summary line under the box
      shows a word count and an estimated duration.
- [ ] Click **Generate audiobook**. The model download starts and the progress
      bar moves.
- [ ] Audio is produced, a player appears, and **pressing play produces
      recognisable speech**.

**If this last box fails, stop and report it.** Nothing below matters until
audio comes out.

### 2. Markdown handling

Use a real `.md` file — a README, some notes, a chapter of something.

- [ ] Expand **Preview the text that will be spoken** before generating. Read
      it. Does it match what you would want read aloud?
- [ ] Headings are spoken as their text, with no `#`.
- [ ] Code blocks are **not** read out.
- [ ] Links are read as their text, with no web address spoken.
- [ ] Lists sound like separate sentences, not one run-on.
- [ ] Tables, if you have any, are comprehensible.
- [ ] Nothing was dropped that you wanted kept, and nothing was read that you
      wanted skipped.

Point 2 is where your judgement is worth more than any test I can write. The
rules are opinions — tell me where mine are wrong.

### 3. Chapters

- [ ] With **Split at Heading 2**, you get one file per `##` section plus a
      complete book.
- [ ] The chapter titles on each track match the headings.
- [ ] The filenames are sensible (`01-chapter-one.mp3`).
- [ ] **Don't split** gives exactly one file.
- [ ] The complete book plays end to end without gaps or repeats at the joins.
- [ ] With a long chapter (or "Don't split" on a long book) and **Max chunk
      length** set low (e.g. 2), the progress line counts through the pieces
      (`Chapter One (1/3)`, etc.) but the chapter is still saved as one file,
      without gaps or repeats at the joins. Setting it to `0` turns the cap off.
- [ ] With **Max file length** set lower than the book (e.g. 0.1), you get
      volumes of similar length instead of one complete book, each starting on
      a chapter. The same goes for MP3, WAV and M4B, and each M4B volume lists
      only its own chapters.

### 4. Formats

- [ ] MP3 generates, downloads and plays in your normal music player.
- [ ] WAV generates, downloads and plays.
- [ ] File sizes look sane (MP3 roughly 1 MB per minute).
- [ ] **M4B** generates as a single file (no separate chapter files, even
      with a multi-chapter document) and plays. Confirm chapter markers
      actually appear and are navigable — try it in more than one player
      (e.g. VLC or a phone's audiobook/podcast app), since this is the least
      proven part of the whole app (see above).
- [ ] **Download chapters as .zip** produces one `.zip` that your OS opens
      normally, containing every chapter file but not the complete book, and
      each one plays back correctly after extracting.

### 5. Settings

- [ ] Changing the **Voice** audibly changes the voice.
- [ ] **Speed** `1.25` is faster and still natural.
- [ ] Set **Device** to `WASM (CPU)` and generate something short. Slower, but
      it works.
- [ ] Set **Precision** to `q8` and confirm it still works.
- [ ] Click **▶ Preview** next to Voice. It downloads the model (first time)
      and plays a short sample in the selected voice without generating a
      full audiobook.
- [ ] Change Voice, Speed and Format, then reload the page. All three come
      back as you left them.

### 6. Robustness

- [ ] **Cancel** during a long run stops it promptly.
- [ ] Generating twice in a row works, and the second run reuses the model
      without re-downloading.
- [ ] The line under **Generate** reads "not downloaded yet" before the first
      run and "Voice model and speech engine saved on this device (… MB) —
      works without internet" after it, and the **Clear saved files** button
      only appears once something is saved.
- [ ] Quit the browser completely, reopen the page, and generate. The progress
      text says "from this device's saved copy" (not "Downloading"), and it
      starts almost immediately. Check this both opened by double-click
      (`file://`) and served (`http://localhost`).
- [ ] In a private/incognito window, either the model is saved for the session
      or the line under Generate says it couldn't be — it should never claim
      "saved" and then re-download.
- [ ] **Clear saved files**, then Generate: it downloads both again.
- [ ] A long document (30+ minutes of audio) completes without the tab dying.
- [ ] **The offline promise.** After one full online Generate (the line under
      the button says "works without internet"), turn off your Wi-Fi, reload the
      page, and generate — once as WAV and once as MP3, since the MP3 encoder is
      a separate file. It should work and never show "Could not load … from the
      CDN". Do this both opened by double-click (`file://`) and served.
- [ ] Coming from a build that saved only the model: the line says the speech
      engine isn't saved yet; one online Generate fixes it; then offline works.
- [ ] Opening a **PDF** or **EPUB** while offline does fail (their readers are
      not saved) with a message saying so — that is expected, not a regression.

### 7. PDF ingestion

Use a real PDF you care about. The heuristics were tuned against fixtures I
invented, so this is where they meet reality.

- [ ] Dropping a `.pdf` fills the Markdown box rather than erroring.
- [ ] Headings came out as headings, so chapter splitting still works.
- [ ] The running head is **not** repeated through the text.
- [ ] Page numbers are gone.
- [ ] Footnote markers are gone from mid-sentence, and footnote text is gone.
- [ ] Index and contents pages are gone.
- [ ] Words broken across a line rejoined, no "exam ple".
- [ ] Paragraphs are paragraphs, not one wall of text and not one line each.
- [ ] A scanned PDF gives the OCR message, not empty output or silence.
- [ ] No "Downloaded from ... by guest on ..." stamp anywhere in the text.
- [ ] No mangled words from ligature glyphs, such as "ªnancial" for financial.

Tell me the ratio that matters: roughly how much of the converted text needed
hand-fixing before it was worth listening to. That number decides whether the
heuristics are good enough or need another pass.

### 8. EPUB ingestion

Use a real `.epub`, ideally one with a proper table of contents.

- [ ] Dropping a `.epub` fills the Markdown box rather than erroring.
- [ ] Chapters appear in the right order.
- [ ] Chapter titles match the book's own table of contents, not generic
      "Chapter 1", "Chapter 2" (unless the book genuinely has no ToC).
- [ ] A cover page (usually just an image) doesn't show up as its own
      near-empty audio file — it should be folded into the next chapter.
- [ ] Any "not for distribution" / ad / bonus-content page some EPUBs include
      is absent, if it was marked non-linear in the book.
- [ ] Formatting inside a chapter — links, lists, tables, emphasis — behaves
      the same way it does for a hand-written Markdown file.

### 9. Batch mode

- [ ] Drop two or three small `.md` files onto the box at once. A queue
      appears above the text box instead of the text loading in directly.
- [ ] Clicking a queued item loads its text into the box; edits there are
      kept when you switch to another item and back.
- [ ] The `×` on a queued item removes it; removing down to one item returns
      to the normal single-document view (queue disappears).
- [ ] The **Generate** button reads "Generate N audiobooks" with 2+ queued.
      Clicking it produces every book's tracks, each under its own heading,
      without redownloading the model between books.
- [ ] The `.zip` button with a batch produces one zip with each book's
      files under its own folder.
- [ ] Dropping a single file with nothing queued still behaves exactly as
      before — straight into the box, no queue shown.

### 10. Installing as an app

- [ ] Serve the folder (see [MANUAL.md](MANUAL.md#serving-the-folder)) rather
      than opening the file directly, and reload once.
- [ ] The browser offers to install the page (address-bar icon, or "Install…"
      in its menu). Install it.
- [ ] The installed app opens in its own window with no address bar.
- [ ] Disconnect from the network and reopen the installed app. It still
      opens (the page itself, not necessarily a not-yet-downloaded model).

---

## What to record as you go

For each problem, the four things that make it fixable:

1. **What you did** — which file, which settings.
2. **What you expected.**
3. **What happened instead** — exact wording of any error.
4. **Your setup** — browser and version, operating system, and whether you have
   a graphics card.

The status line under the Generate button and the numbers in it (audio
produced, elapsed, RTF) are useful — include them for anything speed-related.

## How to capture a useful error

If the page misbehaves, the browser console usually says why.

1. Press **F12** (Mac: **Cmd+Option+I**).
2. Click the **Console** tab.
3. Reproduce the problem.
4. Copy any red lines — right-click, *Copy*, or select and Ctrl+C.

Paste those in verbatim. A screenshot of the console works too. Red text there
is far more useful than a description of the symptom.

---

## Sending it back

**On the pull request** — the most durable place, since it sits with the code:

> https://github.com/Zabin/ZabAudioBooker/pull/1

**Or just tell me here** in Claude Code, in whatever form is convenient — a
list, a paste of console output, or "chapter 3 sounds wrong". I can read the
rough version.

Don't polish it. "The preview looked right but it played nothing and the
console said something about ort-wasm" is a perfectly good bug report.

### Template, if it helps

```
Version:   1.0.0 (at the bottom of the page)
Setup:     Chrome 130 on Windows 11, NVIDIA RTX 4050
Document:  my-notes.md, about 4000 words
Settings:  af_heart, MP3, split at H2, device Auto

Worked:
- Model downloaded (about 3 min), audio generated, speech is clear
- Chapter splitting produced 6 files with the right titles

Didn't work:
- WAV output: clicked Download, file was 0 bytes
- Console said: <paste>

Judgement calls I'd change:
- Tables are read as "Voice: af_heart, Accent: American" which is unbearable
  in a long document; I'd rather skip them by default
- I want the heading pause to be longer
```

That last section is the most valuable one. The bugs I can find by looking
harder; the opinions I cannot.
