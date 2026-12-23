// Turns sound into words, on this device. The page sends it microphone sound and the few words that matter right now.
/* global LoadVosk */
importScripts('vosk.js');

const FILES = {'final.mdl': 'am/', 'HCLr.fst': 'graph/', 'final.ie': 'ivector/', 'final.dubm': 'ivector/', 'final.mat': 'ivector/', 'Gr.fst': 'graph/', 'small.json': '', 'words.txt': ''};
const SIZE = 28.7e6;
let vosk, model, ears, turn = 0, space = 0, spaceSize = 0, got = 0;

async function file(name) {
  const r = await fetch(`${name}.gz`);
  if (!r.ok) throw new Error(`${name} ${r.status}`);
  const counted = r.body.pipeThrough(new TransformStream({transform(chunk, out) { got += chunk.length; postMessage({progress: Math.min(got / SIZE, 1)}); out.enqueue(chunk); }}));
  return new Uint8Array(await new Response(counted.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

async function load() {
  const [engine, ...data] = await Promise.all([LoadVosk(), ...Object.keys(FILES).map(file)]);
  vosk = engine;
  vosk.SetLogLevel(-1);
  const write = (path, bytes) => { vosk.FS.mkdirTree('/model/' + path.replace(/\/?[^/]*$/, '')); vosk.FS.writeFile('/model/' + path, bytes); };
  const text = bytes => new TextDecoder().decode(bytes);
  let words;
  Object.keys(FILES).forEach((name, i) => {
    if (name === 'words.txt') words = text(data[i]);
    else if (name === 'small.json') for (const [path, b64] of Object.entries(JSON.parse(text(data[i])))) write(path, Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
    else write(FILES[name] + name, data[i]);
  });
  model = new vosk.Model('/model');
  Object.keys(FILES).forEach(name => { try { vosk.FS.unlink('/model/' + FILES[name] + name); } catch { /* never written */ } });
  postMessage({ready: true, words});
}

self.onmessage = ({data}) => {
  try {
    if (data.load) load().catch(e => postMessage({error: String(e?.message ?? e)}));
    else if (data.phrases) {                              // a new question: listen only for its answers
      ears?.delete();
      ears = new vosk.Recognizer(model, data.rate, JSON.stringify([...data.phrases, '[unk]']));
      turn = data.turn;
    } else if (data.cut) { if (ears) { ears.FinalResult(); turn = data.cut; } }
    else if (data.sound && ears) {
      const bytes = data.sound.length * 4;
      if (bytes !== spaceSize) { if (space) vosk._free(space); space = vosk._malloc(bytes); spaceSize = bytes; }
      vosk.HEAPF32.set(data.sound, space / 4);
      if (ears.AcceptWaveform(space, data.sound.length)) postMessage({turn, final: JSON.parse(ears.Result()).text});
      else postMessage({turn, partial: JSON.parse(ears.PartialResult()).partial});
    }
  } catch (e) { postMessage({error: String(e?.message ?? e)}); }
};
