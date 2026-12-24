# Caption Workbench

A local-first subtitle editor for creators, educators, translators and anyone preparing accessible video. Open the application directly in a modern browser. No server, install, account or upload is required.

[![Animated capture of the running caption studio](docs/studio-demo.gif)](docs/studio-demo.mp4)

[Watch MP4](docs/studio-demo.mp4) · [Full-resolution screenshot](docs/workbench.png) · [Türkçe](README.tr.md)

The animation is assembled from actual browser captures at controlled media timestamps, with cue selection and timeline zoom changes. It is a silent, time-compressed demonstration, not a mockup or a real-time performance benchmark.

## Start

Download the source ZIP or clone the repository and open `index.html`. Choose a local video or audio file, import UTF-8 SRT or WebVTT captions, or open the built-in example. Choose the included [studio sample video](examples/studio-sample.webm) for a 16-second local preview.

- Edit cue text and millisecond timestamps; seek to the selected cue.
- Review overlaps, out-of-order starts, short durations, reading speed and long lines.
- Shift the entire track by a signed offset or correct linear timing drift with two anchors.
- Search, filter review flags, add/remove cues and undo changes.
- Zoom the timeline 1×–8×, pan the visible window, center a cue and seek within that window.
- Unapplied cue drafts survive filtering; apply or discard before switching cues or modifying/exporting the track. Ctrl/⌘ + Enter applies a cue.
- Loop a selected cue, change playback speed from 0.5× to 2×, jump ±1 second, or use Space and arrow keys outside interactive fields. The playback cursor updates on animation frames; interface transitions respect reduced-motion preferences.
- Export SRT or WebVTT directly from the browser.

The application is built from HTML, CSS and JavaScript, with no third-party runtime dependencies. Media stays in a browser object URL. Changes live in memory until exported. The mobile layout is responsive.

## Deliver a captioned video

The optional local publishing tool turns an edited SRT track into a finished MP4. It uses FFmpeg on your computer, never uploads the video and never overwrites the original.

1. Edit and review the subtitles in the browser, then export SRT.
2. Install Python 3.10+ and FFmpeg with ffprobe, libass and libx264 available on PATH.
3. Choose the kind of delivery you need:

~~~sh
# Selectable captions: preserve compatible H.264/AAC streams without re-encoding.
python publish_video.py "input.mp4" "captions.srt" "accessible.mp4" --language tur

# Visible captions for platforms that do not display subtitle tracks.
python publish_video.py "input.mp4" "captions.srt" "social.mp4" --mode burned
~~~

Selectable mode embeds a mov_text subtitle track. Burned mode encodes the text into the video frames, so viewers cannot switch it off. The latter re-encodes H.264 video and AAC audio; font rendering depends on locally available fonts. Both modes keep only the first ordinary video and first audio stream, omit other streams and chapters, and do not intentionally copy container metadata. This is not a guaranteed metadata anonymizer. Selectable mode requires H.264/AAC input; player support for selectable MP4 subtitles varies.

The tool refuses overlapping or unordered cues, markup/escape characters, captions ending past the media duration and existing output files. It accepts local MP4/MOV/MKV/WebM input up to 8 GiB, four hours and 4096 pixels per axis. A temporary render is verified and published without overwriting via a hard link; the output filesystem must support hard links (e.g. NTFS or ext4). Use trusted local media, since FFmpeg decodes the supplied files.

[Generated example video with burned captions](docs/example-burned.mp4) ? [Selectable caption example](docs/example-selectable.mp4)

## Timing and limitations

The tool handles plain-text cues. WebVTT settings, styles, regions and notes are omitted with warnings; markup is treated as literal text. WebVTT export escapes literal markup and ampersands. Original cue identifiers are not preserved. Media codec support depends on the browser. Preview shows at most four simultaneous captions, and large timelines are sampled. The reading-speed (20 characters/s), duration (1 second) and line-length (42 code points) flags are review heuristics, not universal accessibility standards or certification. This is manual subtitle editing and publishing, not speech recognition or automatic translation.

Limits: UTF-8 subtitle input up to 8 MiB, 20,000 cues, individual cue text up to 32,768 characters, timing below 100 hours. Undo is bounded by 20 edits and approximately 16 MiB of serialized history. Export before closing the page.

## Development

```sh
node --test tests/caption.test.cjs
python tests/test_video.py
```

The optional browser integration test requires Python, Playwright and Chromium:

```sh
python -m pip install playwright
python -m playwright install chromium
python tools/test_browser.py
```

The integration test uses the included synthetic video and fabricated captions, not personal media. It exercises offline loading, seeking, timeline zoom and pan, draft preservation, timing changes, review flags, export/import, and mobile layout. To regenerate the original sample clip, install Pillow and FFmpeg and run \`python tools/generate_studio.py\` with no existing sample file.

The video integration tests generate short videos, extract the selectable caption track and check decoded frame pixels before, during and after the burned caption. They also exercise non-overwrite and validation failures. FFmpeg is required for these tests.

[Türkçe kullanım rehberi](README.tr.md) · [Zoomed timeline](docs/timeline-detail.png)

Recreate the animated demonstration with `python tools/record_demo.py` (Playwright, Chromium and FFmpeg required).

MIT licensed. [Security](SECURITY.md)

### Split and merge captions

Open Split or merge cues below the cue editor. With the current draft applied, place the caret at a text boundary and enter a timestamp inside the cue (or copy the local media playhead). Split preserves both text pieces and the original time interval; merge combines the selected and next ordered cue into one interval, including any gap. Review the reading-speed and overlap flags after editing. Both actions support Undo. The application does not infer linguistic or audio alignment.
