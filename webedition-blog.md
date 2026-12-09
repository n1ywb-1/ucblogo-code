---
title: "UCB Logo Web Edition: An Early Preview"
---

In collaboration with Brian Harvey, I’m pleased to announce an early preview of
**UCB Logo Web Edition**: the original UCB Logo interpreter, lovingly packaged
as an offline-capable Progressive Web App with SVG turtle graphics.

**[Run UCB Logo Web Edition now](https://n1ywb-1.github.io/ucblogo-code/ucblogo.html)**

This is an early preview, so expect rough edges and the occasional breaking
change. It is also real UCB Logo, not a Logo-inspired imitation. The original
C interpreter has been ported to WebAssembly with Emscripten, including the
features that make UCB Logo itself: the interactive evaluator, lists,
higher-order operations, macros, and more.

## Why bring Logo to the web?

A browser is the most widely available computing environment we have. That
matters for Logo: people should be able to experiment, learn, and share programs
without first installing a compiler, choosing an operating system, or owning a
desktop computer.

Other Logo-family environments have flourished on the web while UCB Logo has
mostly remained a native application. WebAssembly now makes it practical to
run the full interpreter in a browser, rather than rebuilding a smaller
lookalike in JavaScript.

The Web Edition is designed for phones as well as desktops. Mobile users get
soft keys for punctuation that is awkward to type on an on-screen keyboard,
while SVG lets turtle drawings scale cleanly from a small phone to a large
display.

## What works today

The preview includes:

- An interactive Logo command line with history and word suggestions
- A built-in source editor
- SVG turtle graphics that remain sharp at different display sizes
- SVG export for saving and sharing drawings
- Experimental frame-by-frame animation
- SVG sprites, including custom turtle shapes made with `makesprite`
- Text-to-speech controls and optional spoken Logo output
- Tone generation
- Source upload and download
- A persistent virtual filesystem backed by browser storage
- Offline support, including an installable Progressive Web App
- A searchable Help dialog with Logo words, the UCB Logo manual, and the Web
  Edition documentation
- Experimental two-way interoperability between Logo and JavaScript

The Web Edition also follows the operating system’s light or dark appearance by
default. You can override that preference in Settings or with `setdarkmode`.

### SVG turtle graphics

SVG is a natural fit for turtle geometry. Drawings stay crisp, can be displayed
at almost any resolution, and can be opened in other graphics tools. The Web
Edition can also render the turtle itself as SVG, so a drawing can become a
reusable sprite.

The preview includes a real-time animation facility based on the browser’s
animation frame API. Logo remains available for interactive development while
an animation runs:

```logo
make "animationact [setheading towards mousepos fd :animationdelta * 0.2]
animationstart
```

In this example the turtle continuously turns toward the pointer and follows
it. Animation features are experimental and may change.

### Logo meets JavaScript

Web Edition can call JavaScript from Logo:

```logo
runjs "|console.log('Called JS from Logo')|
```

JavaScript can also send a command to Logo:

```javascript
runLogo("pr [Called Logo from JS]")
```

This is useful for reaching browser APIs and experimenting with the DOM, but it
is not a security boundary. The preview uses JavaScript `eval()` and Logo
evaluation for this interoperability, so only run code you trust.

Values crossing the bridge are converted to Logo-readable text. Numbers,
booleans, strings, arrays, objects, `null`, and `undefined` have documented
preview behavior, but there is no general object-marshalling layer yet.

## Works offline

Once the app has loaded, the interpreter can run without a network connection.
On supported devices, the browser’s **Add to Home Screen** or **Install App**
action can turn it into a standalone Progressive Web App.

Logo files are stored in a virtual filesystem because web pages cannot freely
access the host filesystem. Open **Settings > Browser storage** to inspect the
current storage state, request persistent storage, and see recent save errors.

Persistent storage is browser-controlled. A grant means the browser has agreed
to protect the site’s data from automatic eviction; it is not a backup. Keep
separate copies of important programs and data, especially on mobile devices.

## Accessibility

Accessibility is part of the design goal, but it is not finished.

Terminal output can be read by assistive technology, and the Web Edition
already includes text-to-speech. Support across the entire interface—command
entry, editing, dialogs, autocomplete, focus behavior, settings, and turtle
drawings—still needs careful testing with screen readers and with people who
use assistive technology.

The roadmap includes:

- Keyboard and screen-reader audits of every workflow
- More predictable input, output, history, and autocomplete announcements
- An accessible description model for complex turtle drawings
- Better handling of animations and reduced-motion preferences
- Optional color-vision, grayscale, and pattern-based drawing modes
- Braille and tactile-graphics research

There is also a longer-term plan for an optional built-in screen reader. It
would complement third-party screen readers rather than replace standard
browser accessibility.

## What is still missing?

The core Logo language runs in the web build, but the preview does not yet
reproduce every facility of the native editions.

Some terminal-oriented words are not implemented because the browser terminal
is currently “dumb.” These include `standout`, `setcursor`, `settextcolor`,
font and text-size controls, and related cursor or margin commands.

Several bitmap-era graphics words do not map directly to SVG, including
`scrunch`, `refresh`, `norefresh`, `savepict`, `loadpict`, and `epspict`.
SVG export is the recommended replacement for saving Web Edition drawings.
Erasing is emulated with a mask layer; it generally looks right, but it is not
pixel-identical to a bitmap erase.

The browser cannot provide a process shell, so `shell` is unavailable there.
The experimental `runjs` word is the web-oriented alternative for interacting
with supported browser capabilities. `shell` continues to work in the Node.js
build.

These gaps do not change the syntax or core behavior of Logo, but early-preview
users should check native-specific assumptions before moving an existing
program.

## How it works

WebAssembly provides a low-level virtual processor and linear memory, but it
does not provide the operating-system services expected by UCB Logo.
Emscripten supplies the POSIX-like runtime needed to compile and run the C
interpreter in the browser.

The larger challenge is responsiveness. A traditional C program runs
synchronously, while a browser must keep servicing its event loop. Asyncify
allows synchronous C code to suspend and resume around asynchronous browser
calls. UCB Logo uses that mechanism to yield regularly without adding a costly
clock check at every opportunity.

Those yields let the interpreter:

- Keep the page responsive
- Render terminal and turtle-graphics updates
- Receive mouse, keyboard, and stop events
- Continue running long or interactive Logo programs

Logo runs like a terminate-and-stay-resident program: its main function
returns, but the runtime remains alive so JavaScript can call back into the
Logo evaluator. Animation can therefore be interactive instead of taking over
the page.

## Supported platforms

The preview is intended for current versions of:

- Chrome
- Firefox
- Edge
- Safari
- Node.js

Mobile browser support is part of the design, but Safari behavior around
installation and storage eviction still needs more testing. Terminal input in
Node.js is also currently incomplete, although Node remains useful for
noninteractive testing.

## Try the preview

Open
**[UCB Logo Web Edition](https://n1ywb-1.github.io/ucblogo-code/ucblogo.html)**,
draw something, open the editor, or explore the Help browser. On a phone, use
the browser’s **Add to Home Screen** or install action if you want the app-like
experience.

This is the beginning rather than the finish line. Test reports, accessibility
feedback, browser-specific findings, and examples of programs that behave
differently from native UCB Logo are all welcome.

Project source:
[n1ywb-1/ucblogo-code](https://github.com/n1ywb-1/ucblogo-code)

Upstream UCB Logo:
[jrincayc/ucblogo-code](https://github.com/jrincayc/ucblogo-code)

Manual:
[UCB Logo manual](https://people.eecs.berkeley.edu/~bh/v2ch14/manual.html)

Thanks to Brian Harvey and Joshua Cogliati for collaborating on this port.

<!--
Co-authored by GitHub Copilot. Scope: blog announcement rewrite. Model: MAI
Code 2; reasoning-effort setting unavailable. Elapsed wall-clock time: 2 minutes
7 seconds. Energy (kWh) and CO2: unavailable; no measured data or defensible
estimation inputs.
-->
