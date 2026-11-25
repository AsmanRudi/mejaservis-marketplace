"""Combine the rendered frames and original English audio using portable FFmpeg."""
import json, subprocess, sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'.python-tools'))
import imageio_ffmpeg
root=Path(__file__).resolve().parents[1]
ff=imageio_ffmpeg.get_ffmpeg_exe()
out=root/'out/pulau-terlarang'
data=json.loads((root/'src/pulau-terlarang/timing.json').read_text(encoding='utf-8'))
inputs=['-i',str(root/'public/pulau-terlarang/atmosphere.wav')]
filters=[]; streams=['[0:a]']
for i,s in enumerate(data['scenes']):
 inputs+=['-i',str(root/f'public/pulau-terlarang/voice-en-{i}.mp3')]
 filters.append(f'[{i+1}:a]adelay={round(s["start"]*1000)}:all=1[v{i}]')
 streams.append(f'[v{i}]')
filters.append(''.join(streams)+f'amix=inputs={len(streams)}:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[mix]')
subprocess.run([ff,'-y','-v','warning',*inputs,'-filter_complex',';'.join(filters),'-map','[mix]','-t',str(data['duration']),'-ar','48000',str(out/'soundtrack.wav')],check=True)
frames=out/'frames-en'
first=sorted(frames.glob('*.jpeg'))[0]
prefix=first.stem.rsplit('-',1)[0]
digits=len(first.stem.rsplit('-',1)[1])
subprocess.run([ff,'-y','-v','warning','-framerate','30','-i',str(frames/f'{prefix}-%0{digits}d.jpeg'),'-i',str(out/'soundtrack.wav'),'-c:v','libx264','-preset','fast','-crf','19','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-movflags','+faststart','-shortest',str(out/'The-Island-That-Followed-Us.mp4')],check=True)
subprocess.run([ff,'-y','-v','warning','-i',str(out/'The-Island-That-Followed-Us.mp4'),'-vf','fps=1/4,scale=216:384,tile=4x3','-frames:v','1',str(out/'contact-sheet.jpg')],check=True)
subprocess.run([ff,'-v','error','-i',str(out/'The-Island-That-Followed-Us.mp4'),'-f','null','-'],check=True)
def stamp(ms):
 h,ms=divmod(ms,3600000);m,ms=divmod(ms,60000);s,ms=divmod(ms,1000)
 return f'{h:02}:{m:02}:{s:02},{ms:03}'
srt='\n\n'.join(f'{i+1}\n{stamp(c["startMs"])} --> {stamp(c["endMs"])}\n{c["text"]}' for i,c in enumerate(data['captions']))
(out/'english-subtitles.srt').write_text(srt,encoding='utf-8')
print(out/'The-Island-That-Followed-Us.mp4')
