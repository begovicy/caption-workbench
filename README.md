# Caption Workbench

A local-first subtitle editor for creators, educators, translators and anyone preparing accessible video. Open the application directly in a modern browser. No server, install, account or upload is required.

![Running workbench with generated media and example captions](docs/workbench.png)

## Start

Download the source ZIP or clone the repository and open `index.html`. Choose a local video or audio file, import UTF-8 SRT or WebVTT captions, or open the built-in example.

- Edit cue text and millisecond timestamps; seek to the selected cue.
- Review overlaps, out-of-order starts, short durations, reading speed and long lines.
- Shift the entire track by a signed offset or correct linear timing drift with two anchors.
- Search, filter review flags, add/remove cues and undo changes.
- Export SRT or WebVTT directly from the browser.

The application is built from HTML, CSS and JavaScript, with no third-party runtime dependencies. Media stays in a browser object URL. Changes live in memory until exported. The mobile layout is responsive.

## Timing and limitations

The tool handles plain-text cues. WebVTT settings, styles, regions and notes are omitted with warnings; markup is treated as literal text. WebVTT export escapes literal markup and ampersands. Original cue identifiers are not preserved. Media codec support depends on the browser. Preview shows at most four simultaneous captions, and large timelines are sampled. The reading-speed (20 characters/s), duration (1 second) and line-length (42 code points) flags are review heuristics, not universal accessibility standards or certification. This is manual subtitle editing, not speech recognition or automatic translation.

Limits: UTF-8 subtitle input up to 8 MiB, 20,000 cues, individual cue text up to 32,768 characters, timing below 100 hours. Undo is bounded by 20 edits and approximately 16 MiB of serialized history. Export before closing the page.

## Development

```sh
node --test tests/caption.test.cjs
```

The optional browser integration test requires Python, Playwright and Chromium:

```sh
python -m pip install playwright
python -m playwright install chromium
python tools/test_browser.py
```

The integration test uses generated audio and fabricated captions, not personal media. It exercises offline loading, seeking, timing changes, review flags, export/import, and mobile layout.

MIT licensed. [Security](SECURITY.md)
