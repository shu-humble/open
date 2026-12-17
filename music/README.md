# Choir Review

`MusicTheory.html` is the distributable, standalone page. Open it directly or serve it as a static file. It needs no CDN, JavaScript sidecar, font download, or audio file.

Development sources:

- `page.html`: minimal interface and styles.
- `core.js`: note spelling, question generation, scales, triads, solfege, and audio event planning.
- `app.js`: browser UI, local persistence, SVG notation, and Web Audio synthesis.

Rebuild and check from the repository root:

```sh
node scripts/build-music.cjs
node tests/choir.test.cjs
node tests/music-preview.cjs
```

The preview is at `http://127.0.0.1:8092/MusicTheory.html`.

The mock exam has 10 note-name questions (five per clef), 8 major-key questions, 6 minor-key questions, and 9 listening questions covering each of the five scale and four triad types once. Solfege is a separate 16-measure practice with generated four-quarter-note measures. These are original practice questions based on the supplied study objectives, not reproductions of the teacher's actual exam or inaccessible reference documents.

Natural minor descending and classical melodic minor descending share one answer because their pitches are identical. Key-signature questions explicitly specify major or minor; enharmonic spellings are not interchangeable answers to written key signatures. All 21 spelled note choices are displayed consistently rather than sampled distractors.

Only settings, aggregate practice counts, and the optional reflection draft are stored in the browser. Audio contexts are created on a playback gesture. Leaving the page, changing questions, or stopping playback cancels scheduled sound. The timer runs only when enabled.

Correct answers advance automatically. Incorrect answers keep the question active without revealing the solution; students can retry or skip. Every submitted attempt counts toward accuracy; repeated mistakes count separately. Skipping an unattempted question counts as one incorrect attempt. Correct answers remain visible for 1.2 seconds before advancing. Listening questions play once on entry, subject to browser audio permission. Answer review is available after the session ends. The practice page has no link back to Schedule or other personal-site pages.

The selected practice bank is stored locally and applies to short mixed practice and individual-topic practice. Students can choose 5, 10, 20 or unlimited mixed questions. The separately labelled complete 33-question mock exam always covers the full syllabus. Listening mistakes show a comparison of all scale or triad patterns without selecting the correct answer.
