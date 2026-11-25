import asyncio, json, math, random, struct, subprocess, sys, wave
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / '.python-tools'))
import edge_tts, imageio_ffmpeg

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/pulau-terlarang'
FF = Path(imageio_ffmpeg.get_ffmpeg_exe())
FP = FF.with_name('ffprobe.exe')
LINES = [
 'You and two pirates wash ashore on a forbidden island.',
 'Dozens of eyes follow you through the trees.',
 'A giant serpent blocks your path.',
 'You race back toward the beach.',
 'Then the captain hears his mother calling from the forest.',
 'But his mother died ten years ago.',
 'Do not look back! the captain shouts.',
 'You cut the rope, raise the sail, and escape the island.',
 'At sunrise, the three of you finally breathe again.',
 'But four shadows stretch across the water.',
 'Someone whispers behind the captain.',
 'Thank you for taking me home.'
]

async def main():
 OUT.mkdir(parents=True, exist_ok=True)
 scenes=[]; captions=[]; cursor=.5
 for i, text in enumerate(LINES):
  target=OUT/f'voice-en-{i}.mp3'
  boundaries=[]
  if not target.exists():
   voice=edge_tts.Communicate(text, 'en-US-GuyNeural', rate='-7%', boundary='WordBoundary')
   with target.open('wb') as audio:
    async for chunk in voice.stream():
     if chunk['type']=='audio': audio.write(chunk['data'])
     elif chunk['type']=='WordBoundary': boundaries.append(chunk)
   (OUT/f'words-en-{i}.json').write_text(json.dumps(boundaries),encoding='utf-8')
  else:
   boundaries=json.loads((OUT/f'words-en-{i}.json').read_text())
  pcm=subprocess.check_output([str(FF),'-v','error','-i',str(target),'-f','s16le','-ac','1','-ar','24000','pipe:1'])
  duration=len(pcm)/48000
  start=cursor; end=cursor+duration
  scenes.append(dict(id=i,start=start,end=end+.18,text=text))
  for n in range(0,len(boundaries),5):
   group=boundaries[n:n+5]
   a=start+group[0]['offset']/1e7
   b=start+(group[-1]['offset']+group[-1]['duration'])/1e7
   captions.append(dict(text=' '.join(w['text'] for w in group),startMs=round(a*1000),endMs=round(b*1000),timestampMs=round(a*1000),confidence=None))
  cursor=end+.18
  print(f'Voice {i+1}/{len(LINES)}: {duration:.2f}s',flush=True)
 duration=cursor+1.4
 data=dict(duration=duration,scenes=scenes,captions=captions)
 (ROOT/'src/pulau-terlarang/timing.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8')
 # Original synthesized ocean, ominous drone and sparse impact effects.
 rng=random.Random(7); sr=24000; last=0
 with wave.open(str(OUT/'atmosphere.wav'),'wb') as wav:
  wav.setparams((1,2,sr,0,'NONE','not compressed'))
  samples=bytearray()
  for n in range(int(duration*sr)):
   t=n/sr; last=.96*last+.04*rng.uniform(-1,1)
   ocean=last*(.17+.06*math.sin(t*.8))
   drone=.023*math.sin(math.tau*55*t)+.014*math.sin(math.tau*58.2*t)
   hit=0
   for j in [2,4,6,9,11]:
    dt=t-scenes[j]['start']
    if 0<=dt<1.5: hit+=.16*math.exp(-dt*5)*math.sin(math.tau*(65*dt-13*dt*dt))
   v=(ocean+drone+hit)*min(1,t/1.5,max(0,(duration-t)/1.2))
   samples.extend(struct.pack('<h',int(max(-1,min(1,v))*32767)))
  wav.writeframes(samples)
 print(f'Total: {duration:.2f}s',flush=True)

asyncio.run(main())
