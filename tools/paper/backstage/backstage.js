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
<h3>Choose the Editor’s voice</h3><p>All of them read the same two jokes, with his pauses. Tell me in the chat, for example: Hindi 2, English 1.</p>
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
    if (b.dataset.ear != null) import('./report.js');
    stop();
    box.remove();
    link.focus();
  };
  document.body.append(box);
  box.querySelector('button').focus();
};
