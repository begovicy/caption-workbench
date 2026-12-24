# Security

Runs locally in a browser. No network requests, external scripts, accounts or media upload are implemented. Imported caption text is rendered using textContent. WebVTT exports escape markup; SRT exports preserve plain input text. Do not distribute private captions or media. No independent security audit has been performed. Report vulnerabilities privately using GitHub Security.

The optional Python video publisher invokes installed FFmpeg/ffprobe without a shell, accepts only selected local media and SRT, and disables network protocols on the primary input. FFmpeg parses media containers and is not sandboxed. Use trusted files and keep FFmpeg patched. The publisher writes a new output file; it does not overwrite existing files. It is not a forensic metadata scrubber.
