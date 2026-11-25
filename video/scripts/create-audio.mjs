import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const destination = resolve(here, '../public/mejaservis-ambient.wav');
const sampleRate = 44100;
const seconds = 60;
const samples = sampleRate * seconds;
const header = Buffer.alloc(44);
header.write('RIFF', 0); header.writeUInt32LE(36 + samples * 4, 4); header.write('WAVE', 8);
header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(2, 22);
header.writeUInt32LE(sampleRate, 24); header.writeUInt32LE(sampleRate * 4, 28); header.writeUInt16LE(4, 32); header.writeUInt16LE(16, 34);
header.write('data', 36); header.writeUInt32LE(samples * 4, 40);
const pcm = Buffer.alloc(samples * 4);
const chordSets = [[146.83,185,220], [123.47,146.83,185], [98,123.47,146.83], [110,138.59,164.81]];
const melody = [293.66,329.63,369.99,440,369.99,329.63,293.66,246.94,293.66,329.63,369.99,493.88];
const tau = Math.PI * 2;

for (let i = 0; i < samples; i++) {
  const t = i / sampleRate;
  const chord = chordSets[Math.floor(t / 15) % chordSets.length];
  const pad = chord.reduce((sum, hz, index) => sum + Math.sin(tau * hz * t + index * .3), 0) * .026;
  const beat = Math.floor(t / .5);
  const local = t - beat * .5;
  const bellHz = melody[beat % melody.length];
  const bell = Math.sin(tau * bellHz * local) * Math.exp(-local * 5.8) * .075;
  const kickLocal = t % 2;
  const kickHz = 82 - kickLocal * 23;
  const kick = Math.sin(tau * kickHz * kickLocal) * Math.exp(-kickLocal * 10) * .045;
  const fadeIn = Math.min(1, t / 1.6);
  const fadeOut = Math.min(1, (seconds - t) / 2.8);
  const sample = Math.max(-.95, Math.min(.95, (pad + bell + kick) * fadeIn * fadeOut));
  const value = Math.round(sample * 32767);
  pcm.writeInt16LE(value, i * 4);
  pcm.writeInt16LE(Math.round(value * .97), i * 4 + 2);
}

await mkdir(dirname(destination), { recursive: true });
await writeFile(destination, Buffer.concat([header, pcm]));
console.log(`Created ${destination}`);
