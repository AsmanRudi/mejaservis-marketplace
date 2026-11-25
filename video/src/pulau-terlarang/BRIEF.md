# The Island That Followed Us

Original fictional pirate horror story. Three survivors escape a forbidden island with an unseen fourth passenger. No factual supernatural claims. White round-head stick figures are adapted from the installed stick-figure-shorts kit, with original pirate costumes, forest, serpent, ship and ghost.

Format: 1080 x 1920, 30 fps. English narration and plain white English subtitles. Voice: Edge TTS en-US-GuyNeural, -7% rate. ElevenLabs is not configured. This is an alternative voice service; check its applicable usage terms before commercial distribution.

Each scene starts at its recorded sentence. timing.json stores scene cues and five-word caption groups derived from the service's word timestamps. Original procedural ocean ambience, drone and impacts are synthesized by scripts/pulau-audio.py. Final audio is normalized to -16 LUFS with a -1.5 dB true-peak target.

## Reproduce

From the repository root, run `python video/scripts/pulau-audio.py` to generate the narration, timing and ambience. Python dependencies are installed locally in video/.python-tools (edge-tts and imageio-ffmpeg). Node dependencies already exist in video/node_modules.

Run Remotion via a working Node executable, using src/pulau-terlarang/entry.jsx and composition PulauTerlarang. Set TEMP and TMP to a directory without an exclamation mark, such as D:/Website/Jasa-servisHP/tmp. Render an image sequence to out/pulau-terlarang/frames-en with --sequence --muted --image-format=jpeg. Then run `python video/scripts/pulau-export.py` from the repository root.

The installed Node shim is unconfigured, so the Codex bundled Node was used. Remotion's packaged FFmpeg and FFprobe crash on this machine; the export script uses imageio-ffmpeg's portable FFmpeg instead. Changes are local to this video; system PATH and NVM settings were not changed.

Validation: see out/pulau-terlarang/verification.txt for measured output information. Visual inspection and audio analysis are not a substitute for a full human watch and listen before publishing. Nothing has been uploaded.
