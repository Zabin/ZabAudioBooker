# Changelog

## 1.0.0

The first release.

**What it does**

- Turns Markdown, EPUB and PDF files into audiobooks in the browser, with 28
  English voices. Nothing is uploaded.
- Saves MP3, WAV or M4B: one file per chapter and the complete book, or an M4B with
  its chapters built in.
- Queues several documents as a batch, remembers your settings, and works offline
  once the voice has been downloaded.

**Since the last development version**

- Long chapters are saved as one file each, not in 10-minute pieces.
- Books over **Max file length** (new, 2 hours by default) are saved as volumes of
  similar length, cut between chapters, in every format.
- The `.zip` holds the chapters without the complete book, which is the same audio
  again.
- Text that used to be lost or misread in Markdown and EPUB files (nested lists,
  tables, indented code, links with brackets, prefixed EPUB files) is read correctly.
- **Cancel** and **Preview** always respond, and a run that can't use the graphics card
  switches to the processor for the rest of a batch.
- Updating the app no longer deletes the saved voice.
- Numbers such as 2.5 and $4.50 are read whole, not cut at the decimal point.
- A line ending in a colon is read with a clean pause, and apostrophes no longer
  leave a gap in file names.

**Known limits**

- Two-column PDFs come out scrambled, and scanned PDFs have no text to read.
- Reading a PDF or an EPUB needs internet each time, for the reader itself.
- WAV and M4B are uncompressed, about 173 MB per hour.
