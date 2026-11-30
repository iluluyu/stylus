# Pen and touch annotations

Click the toolbar's pen icon to open **Drawing tools**, then choose **Pencil**
(`P`), **Pen** (`Shift+P`) or **Eraser** (`E`). Pencil draws freehand; Pen places
anchors and Bézier curves. A stroke on blank canvas saves to `project/canvas.json`;
a stroke inside an artboard saves as editable SVG. Use **Hand** (`H`) to navigate.

Choose **Drawing tools → Eraser** or press `E`. Tap a stroke or drag across
several to erase whole strokes on that surface. Erasing preserves ordinary
artboard text, shapes and arrows. Use `Ctrl+Z` / `⌘Z` to undo an erase gesture;
press `P` to return to Pencil. In Pencil mode, the pen's reversed tip also
works when the browser reports the standard pen eraser event. Use `E` for
pens or drivers that report the reverse tip as an ordinary point.

Eraser only removes visible Pencil strokes stamped by the editor. Pen vectors,
fully transparent strokes and clipped portions are protected. Older files may
contain unmarked strokes indistinguishable from ordinary SVG or Pen shapes;
select an unmarked stroke and press `Delete` if you want to remove it.

The browser may report a digitizer as a pen, a mouse or touch. Pencil accepts
primary contact for all three and uses a fixed stroke width. Hover and barrel
button presses do not draw. Browser/OS handling of pen side buttons, pressure,
palm rejection and driver profiles varies by device.

If the mouse works but the pen tip does not, reload the editor and try `P`
before drawing to rule out toolbar selection. Record the tablet model, OS,
browser/version, and whether the pen works on both blank canvas and inside the
artboard. On Windows, start with the tablet driver's standard browser profile;
try a browser-specific Windows Ink setting if the driver supports one. Avoid
changing the global profile for other drawing apps.

## Verify on real hardware

1. Select Pencil using the pen tip. Draw a long curve and a quick short mark
   on the blank canvas and inside an artboard. Check that each draws once.
2. Start a stroke outside the artboard, cross its edge, and lift. Try a second
   stroke after a cancellation. Confirm hover and the barrel button leave no ink.
3. Press `E` and sweep through two strokes. Confirm both are removed and one
   undo restores them. Test the inverted tip in Pencil mode if your pen has one.
4. Reload after saving; the remaining marks should still be present. Repeat
   with mouse and, if supported, finger input. Check navigation in Hand mode.

`npm run test:pen` uses Chromium's input protocol for pen/touch and Playwright
mouse events. It also dispatches the standard inverted-pen event synthetically.
These tests cover event handling and local persistence, not Windows Ink drivers,
USB tablets or Apple Pencil hardware. To capture before/after and undo screenshots,
set `DESIGN_PEN_SCREENSHOTS` to a directory outside the checkout before running.

References: [Pointer Events](https://www.w3.org/TR/pointerevents3/),
[WebKit Pointer Events support](https://webkit.org/blog/9674/new-webkit-features-in-safari-13/),
[Wacom Chrome troubleshooting](https://support.wacom.com/hc/en-us/articles/1500006273281-Why-is-Google-Chrome-not-accepting-clicks-or-is-lagging).
