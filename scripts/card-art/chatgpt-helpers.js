// Page helpers for driving a ChatGPT chat from Claude in Chrome.
// Paste this whole file into the javascript tool on the chatgpt.com tab once after opening or reloading the chat.
// They are lost on every page reload.
//
//   await window.__dlNew('x', true)   mark every image already in the chat as seen (run once, before Batch 1)
//   await window.__poll('c03', 3)     wait for the reply to "BATCH 3 (...)", then download its new image to
//                                     Downloads as c03-<bytes>.png. Returns 'DONE <file>', 'WAIT ...' (call it
//                                     again; each call stays under the tool's 45 s limit) or 'STOP ...' (quota
//                                     or content refusal).
//
// Every batch prompt must start with "BATCH <n> (" so __poll can find it. Chrome must allow multiple downloads
// for chatgpt.com (the user already allowed it on this machine).

window.__mwSeen = window.__mwSeen || [];

window.__dlNew = async function (prefix, dry) {
  const out = [];
  for (const i of document.querySelectorAll('main img[alt]')) {
    if (i.naturalWidth < 1000 || !i.closest('[data-testid="generated-image-preview"]')) continue;
    const b = await (await fetch(i.src)).blob();
    if (window.__mwSeen.includes(b.size)) continue;
    window.__mwSeen.push(b.size);
    if (dry) continue;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = prefix + '-' + b.size + '.png';
    document.body.appendChild(a); a.click(); a.remove();
    out.push(a.download);
    await new Promise(r => setTimeout(r, 500));
  }
  return out;
};

window.__bottom = async () => {
  const s = [...document.querySelectorAll('main *')]
    .filter(e => e.scrollHeight > e.clientHeight + 50 && /auto|scroll/.test(getComputedStyle(e).overflowY))
    .sort((a, b) => b.scrollHeight - a.scrollHeight)[0];
  if (s) s.scrollTop = s.scrollHeight;
  await new Promise(r => setTimeout(r, 800));
};

window.__poll = async (label, n) => {
  let calm = 0, all = '';
  for (let t = 0; t < 8; t++) {
    await window.__bottom();
    all = document.querySelector('main').innerText;
    const txt = all.slice(all.lastIndexOf('BATCH ' + n + ' ('));
    if (/infringir|normas de contenido|cuota de uso|usage limit|content policy|quota/i.test(txt)) return 'STOP ' + txt.slice(-300);
    const busy = /Haciendo|Creando|Generando|Creating|Generating|\d+\s*%/.test(txt.slice(-600));
    const answered = /ChatGPT (dijo|said):/.test(txt);
    if (!busy && answered) {
      calm++;
      if (calm >= 2) { const d = await window.__dlNew(label); if (d.length) return 'DONE ' + d.join(', '); }
    } else calm = 0;
    await new Promise(r => setTimeout(r, 4000));
  }
  return 'WAIT ' + all.slice(-150).replace(/\n+/g, ' ');
};

'helpers ready';
