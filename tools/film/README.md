# The newspaper's trailer

It films the real page with the page's own sound, and rebuilds itself when the page changes.

```sh
node tools/film/trailer.mjs /tmp/trailer     # about 15 minutes on four processor cores
```

It needs Playwright and ffmpeg, and Python 3 with numpy.

1. `take.mjs` plays a round once without filming it, and notes when the Editor says each line and where the band's beat falls.
2. `shots.mjs` says where to cut. It names moments ("They were not", beat 44 of the minute), not seconds, so new voices or shorter pauses need no new list.
3. `take.mjs` films those shots, three at a time. `clock.js` holds the page's clock still between two pictures, so nothing stutters however slow the computer is, and every sound falls on its own picture.
4. `cut.py` joins them.

One thing is staged. Nobody sits at the computer that films, so a stand-in tells the page when somebody is laughing. Everything else is what a visitor gets.
