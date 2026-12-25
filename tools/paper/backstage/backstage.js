// Only in the private preview: a small page for the people making this. Listen to the voices, and test the laugh detector on a real phone.
// The preview keeps each paper's nine sound files in one, so there are fewer files to send.
const bundles = new Map();
window.unpack = async what => {
  const [, folder, name] = (typeof what === 'string' && what.match(/^((?:papers|clips)\/[^/]+)\/(.+)\.mp3$/)) || [];
  if (!name) return null;
  if (!bundles.has(folder))
    bundles.set(
      folder,
      fetch(folder + '.json').then(r => r.json()),
    );
  const text = (await bundles.get(folder).catch(() => ({})))[name];
  return text
    ? new Response(
        Uint8Array.from(atob(text), c => c.charCodeAt(0)),
        { headers: { 'content-type': 'audio/mpeg' } },
      )
    : null;
};
const css = `
#backstage { position: fixed; inset: 0; z-index: 20; overflow: auto; background: #fff3d8; color: #201a5e; padding: max(20px, env(safe-area-inset-top)) 18px 40px; font: 400 18px/1.42 Text, serif; }
#backstage > div { max-width: 640px; margin: auto; display: grid; gap: 14px; }
#backstage h2 { font: 700 34px/1 Head, sans-serif; margin: 0; }
#backstage h3 { font: 700 24px/1.1 Head, sans-serif; margin: 14px 0 0; }
#backstage p { margin: 0; }
#backstage button { color: inherit; border-color: currentColor; min-height: 54px; text-align: left; width: 100%; }
#backstage button.on { background: #cf2f1c; border-color: #cf2f1c; color: #fff; }
#backstage .shut { width: auto; justify-self: start; }
#backstage .pair { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); align-items: start; }
#backstage.wide > div { max-width: 1040px; }
#backstage .two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
#backstage figure { margin: 0; }
#backstage img { width: 100%; display: block; }
#backstage figcaption { font: 600 15px/1.6 Label, sans-serif; }
#backstage article { background: #fffdf6; border: 2px solid #201a5e; padding: 16px 16px 18px; display: grid; gap: 10px; }
#backstage article h3 { margin: 0; font-size: 27px; line-height: 1.12; }
#backstage article p + p { margin-top: 2px; }
#backstage article small { display: block; font: italic 400 15px/1.35 Text, serif; opacity: 0.75; }
#backstage article button { text-align: center; }
#backstage .code { font: 700 40px/1 Head, sans-serif; letter-spacing: 0.18em; }
#behind { border: 0; padding: 0; min-height: 44px; font: 600 15px/1.2 Label, sans-serif; text-decoration: underline; text-underline-offset: 3px; justify-self: start; }`;
const VOICES = {
  'In Hindi': [
    ['hi-1-mahesh', 'Mahesh', 'the driest, and very deep. In use now'],
    ['hi-2-anand', 'Anand', 'the deepest'],
    ['hi-3-kabir', 'Kabir', 'more like talking'],
    ['hi-4-ratan', 'Ratan', 'quicker, with long pauses'],
    ['hi-5-ashok', 'Ashok', 'a newsreader, livelier'],
  ],
  'In English': [
    ['en-1-rustom', 'Rustom', 'the driest. In use now'],
    ['en-2-varun', 'Varun', 'as dry, and deeper'],
    ['en-3-girish', 'Girish', 'the deepest'],
    ['en-4-sarang', 'Sarang', 'a storyteller'],
  ],
};
document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
const link = Object.assign(document.createElement('button'), {
  id: 'behind',
  type: 'button',
  textContent: 'Backstage: choose his voice, test the microphone',
});
document.querySelector('#cover').append(link);
// Two papers about the same thing, side by side, with nothing that tells who wrote which
let pairs = null;
fetch('pairs.json')
  .then(r => (r.ok ? r.json() : null))
  .then(p => (pairs = p))
  .catch(() => {});
// Pictures of an older version beside the present one
let stills = null;
fetch('backstage/stills.json')
  .then(r => (r.ok ? r.json() : null))
  .then(p => (stills = p))
  .catch(() => {});
function compare() {
  const box = document.createElement('div'),
    chosen = [],
    safe = t => Object.assign(document.createElement('i'), { textContent: t || '' }).innerHTML,
    line = (t, en, tag = 'p') => `<${tag} >${safe(t)}${en ? `<small lang="en">${safe(en)}</small>` : ''}</${tag}>`;
  box.id = 'backstage';
  box.className = 'wide';
  const draw = () => {
    const n = chosen.length,
      q = pairs[n];
    box.scrollTop = 0;
    if (!q)
      box.innerHTML = `<div><h2>Thank you.</h2><p>Send me these letters in the chat:</p><p class="code">${chosen.join('')}</p><button type="button" data-copy>Copy the letters</button><button type="button" data-again>Read them again</button><button type="button" class="shut">Back to the paper</button></div>`;
    else {
      const card = (p, name) =>
        `<article lang="${q.lang}">${line(p.headline, p.english?.headline, 'h3')}${line(p.lead, p.english?.lead)}${p.jokes
          .map(([setup, punch, en]) => `<div>${line(setup)}${line(punch)}${en ? `<small lang="en">${safe(en)}</small>` : ''}</div>`)
          .join('')}<button type="button" lang="en" data-pick="${name}">This one is funnier</button></article>`;
      box.innerHTML = `<div><h2>${n + 1} of ${pairs.length}</h2><p>What was told: <em lang="${q.lang}">“${safe(q.told)}”</em></p><p>Read both aloud if you can, with a straight face.</p><div class="pair">${card(q.a, 'A')}${card(q.b, 'B')}</div><button type="button" class="shut">Stop here</button></div>`;
    }
    box.querySelector('button').focus({ preventScroll: true });
  };
  box.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.copy != null) return navigator.clipboard?.writeText(chosen.join('')).then(() => (b.textContent = 'Copied'), () => {}); // prettier-ignore
    if (b.dataset.again != null) chosen.length = 0;
    else if (b.dataset.pick) chosen.push(b.dataset.pick);
    else {
      box.remove();
      return link.focus();
    }
    draw();
  };
  document.body.append(box);
  draw();
}
let playing = null;
const stop = () => {
  playing?.sound.pause();
  playing?.button.classList.remove('on');
  playing = null;
};
link.onclick = () => {
  const box = document.createElement('div');
  box.id = 'backstage';
  box.innerHTML = `<div><h2>Backstage</h2><p>Only this private preview has this page.</p>
${stills ? `<h3>Old and new</h3>${stills.map(([name, a, b]) => `<p>${name}</p><div class="two"><figure><img src="backstage/${a}" alt=""><figcaption>Old</figcaption></figure><figure><img src="backstage/${b}" alt=""><figcaption>New</figcaption></figure></div>`).join('')}` : ''}
<h3>Choose the Editor’s voice</h3><p>All of them read the same two jokes, with his pauses. Tell me in the chat, for example: Hindi 2, English 1.</p>
${pairs ? '<h3>Which paper is funnier?</h3><p>Six short pairs, about three minutes.</p><button type="button" data-pairs>Start reading</button>' : ''}
${Object.entries(VOICES)
  .map(
    ([title, list]) =>
      `<h3>${title}</h3>${list.map(([file, name, about], i) => `<button type="button" data-file="${file}">${i + 1}. ${name}: ${about}</button>`).join('')}`,
  )
  .join('')}
<h3>Test the laugh detector</h3><p>This shows what the microphone hears while you play a round. Play one with somebody laughing and one with people only talking, then send me a picture of the green text.</p>
<button type="button" data-ear>Show what the microphone hears</button><button type="button" class="shut">Back to the paper</button></div>`;
  box.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.file) {
      const again = playing?.button === b;
      stop();
      if (again) return;
      const sound = new Audio(`backstage/${b.dataset.file}.mp3`);
      playing = { button: b, sound };
      b.classList.add('on');
      sound.onended = stop;
      sound.play().catch(stop);
      return;
    }
    if (b.dataset.ear != null)
      for (let i = 0; i < 3; i++) document.getElementById('days').parentElement.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    stop();
    box.remove();
    link.focus();
    if (b.dataset.pairs != null) compare();
  };
  document.body.append(box);
  box.querySelector('button').focus();
};
