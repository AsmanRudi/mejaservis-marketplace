import React from 'react';
import {AbsoluteFill, Audio, Composition, Sequence, interpolate, registerRoot, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Figure, blinkAt} from './kit';
import timing from './timing.json';

const ink='#111a20';
const clamp={extrapolateLeft:'clamp',extrapolateRight:'clamp'};
function Pirate({x,y,scale=1,coat='#ba7445',captain=false,phase=0,running=false,mood='worried',arm=15}) {
 return <g><Figure x={x} y={y} s={scale} coat={coat} hair="none" mood={mood} blink={blinkAt(phase,Math.round(x))} walk={running?phase*.34:0} armR={arm} scarf={captain?'#9c5849':undefined}/>
 <g transform={`translate(${x} ${y-352*scale}) scale(${scale})`}>
 {captain?<path d="M -77 -35 Q -100 -76 -55 -72 Q 0 -135 55 -72 Q 100 -76 77 -35 Z" fill="#283039" stroke={ink} strokeWidth="7"/>:<path d="M -62 -22 Q -70 -93 30 -67 Q 68 -50 62 -22 Z M 55 -25 L 95 -4 L 76 -45" fill={coat} stroke={ink} strokeWidth="7"/>}
 {captain&&<><circle cy="-68" r="12" fill="#f5ead6"/><path d="M -20 -48 L 20 -40 M -20 -40 L 20 -48" stroke="#f5ead6" strokeWidth="5"/></>}
 </g></g>;
}
function Forest({f,eyes=false}) {return <>
 <rect width="1080" height="1920" fill="#101e25"/>
 <circle cx="810" cy="330" r="112" fill="#aabcb9" opacity=".45"/>
 <path d="M 650 410 L 250 1470 L 1000 1470 Z" fill="#b5d9cd" opacity=".065"/>
 {[0,1,2,3,4,5,6].map((i)=><g key={i} transform={`translate(${i*195-40} ${i%2*100})`}><path d="M 0 1430 Q 65 800 15 130 L 95 80 Q 140 780 90 1430 Z" fill={i%2?'#25363b':'#17292e'}/><path d="M 65 470 L -85 290 M 80 700 L 210 480 M 57 270 L 180 150" stroke="#203239" strokeWidth="32" fill="none"/></g>)}
 <path d="M 0 1380 Q 500 1190 1080 1350 L 1080 1920 L 0 1920Z" fill="#35413d"/>
 {eyes&&[0,1,2,3,4,5].map(i=><g key={i} opacity={.65+.3*Math.sin(f*.07+i)} transform={`translate(${90+i*175} ${850+(i%3)*120})`}><ellipse rx="10" ry="5" fill="#ddd49d"/><ellipse cx="30" rx="10" ry="5" fill="#ddd49d"/></g>)}
 </>}
function Sea({f,dawn=false}) {return <>
 <rect width="1080" height="1920" fill={dawn?'#505e67':'#101f2c'}/>
 <circle cx="830" cy={dawn?760:350} r="115" fill={dawn?'#d9b391':'#99b4bc'} opacity=".8"/>
 <path d="M -80 1000 Q 120 620 310 970 Q 440 650 650 1030 Z" fill="#172c31"/>
 <rect y="1030" width="1080" height="890" fill={dawn?'#425c65':'#183543'}/>
 {Array.from({length:17},(_,i)=><path key={i} d={`M -100 ${1070+i*49} q 150 ${Math.sin(f*.04+i)*16} 300 0 t 300 0 t 300 0 t 300 0`} transform={`translate(${Math.sin(f*.02+i)*40} 0)`} stroke={dawn?'#b9b9a5':'#688e96'} strokeWidth="3" opacity=".25" fill="none"/>)}
 </>}
function Ship({f,crew=true,dawn=false}) {return <g transform={`translate(0 ${Math.sin(f*.035)*10})`}>
 <path d="M 80 1270 Q 530 1320 1010 1240 L 865 1430 Q 540 1510 215 1410 Z" fill="#624c40" stroke={ink} strokeWidth="12"/>
 <path d="M 190 1340 Q 550 1400 920 1310 M 250 1395 Q 550 1440 850 1365" fill="none" stroke="#92725a" strokeWidth="5"/>
 <path d="M 585 1270 L 585 440" stroke="#6b5749" strokeWidth="23"/>
 <path d="M 607 530 Q 920 760 840 1040 L 610 1040 Z" fill={dawn?'#ded4bc':'#a5a89e'} stroke={ink} strokeWidth="7"/>
 <path d="M 585 470 L 715 497 L 585 550Z" fill="#252b30"/>
 {crew&&<><Pirate x={290} y={1280} scale={.68} coat="#a77a47" phase={f} mood={dawn?'happy':'worried'}/><Pirate x={440} y={1280} scale={.8} captain phase={f} mood={dawn?'happy':'worried'}/><Pirate x={775} y={1280} scale={.67} coat="#5f858b" phase={f} mood={dawn?'happy':'worried'}/></>}
 </g>}
function Ghost({x=780,y=1120,f,scale=1,opacity=.8}) {return <g opacity={opacity} transform={`translate(${x} ${y+Math.sin(f*.05)*17}) scale(${scale})`}>
 <path d="M -48 -210 Q -100 -100 -125 115 L -60 85 L -25 125 L 20 90 L 65 120 L 105 92 Q 87 -120 48 -210Z" fill="#b8cbc2" opacity=".4"/>
 <ellipse cy="-237" rx="57" ry="74" fill="#c5d3c8"/>
 <path d="M -58 -230 Q -90 -355 0 -333 Q 92 -340 59 -187 L 35 -275 L -34 -270 L -61 -165Z" fill="#152027"/>
 <ellipse cx="-19" cy="-232" rx="9" ry="12" fill="#1a2427"/><ellipse cx="19" cy="-232" rx="9" ry="12" fill="#1a2427"/><ellipse cy="-192" rx="11" ry="19" fill="#1a2427"/>
 <path d="M -46 -170 Q -110 -90 -180 -125 M 48 -170 Q 130 -130 163 -185" stroke="#b9cbc3" strokeWidth="15" fill="none"/>
 </g>}
function Scene({id,f,p}) {
 const run=id===3||id===6;
 if(id===0) return <><Sea f={f}/><Ship f={f} crew={false}/><Pirate x={330+p*100} y={1580} scale={.85} phase={f} running/><Pirate x={520+p*100} y={1530} captain phase={f} running/><Pirate x={760+p*65} y={1560} scale={.85} coat="#5f858b" phase={f} running/></>;
 if(id<=6) return <><Forest f={f} eyes={id===1}/>
 {(id===4||id===5)&&<Ghost f={f} x={785} y={1040} scale={id===5?1.6:1} opacity={Math.min(.8,p*4)}/>}
 {id===2?<><Pirate x={240} y={1430} scale={1.05} captain phase={f} mood="surprised"/><path d={`M 980 1450 Q 650 1500 570 1330 Q 430 1170 750 1150 Q 960 1100 790 ${970-p*140}`} stroke="#121e1c" strokeWidth="130" fill="none" strokeLinecap="round"/><path d={`M 980 1450 Q 650 1500 570 1330 Q 430 1170 750 1150 Q 960 1100 790 ${970-p*140}`} stroke="#586955" strokeWidth="105" fill="none" strokeLinecap="round"/><ellipse cx="790" cy={930-p*140} rx="100" ry="69" fill="#657761" stroke={ink} strokeWidth="8"/><ellipse cx="755" cy={910-p*140} rx="8" ry="18" fill="#ddcc84"/><path d={`M 795 ${990-p*140} l 0 55 l -15 17 m 15 -17 l 15 17`} stroke="#bf6965" strokeWidth="5" fill="none"/></>:
 <><Pirate x={run?100+p*780:300} y={1450} scale={id===5?1.3:.95} captain phase={f} running={run} mood={id>=4?'surprised':'worried'} arm={id===6?-105:20}/>
 {id!==5&&<><Pirate x={run?-60+p*780:540} y={1490} scale={.8} phase={f} running={run}/><Pirate x={run?-210+p*780:780} y={1470} scale={.8} coat="#5f858b" phase={f} running={run}/></>}
 {id===6&&<path d="M 320 1060 L 425 1030" stroke="#d3dad0" strokeWidth="9"/>}</>}
 </>;
 if(id===7) return <><Sea f={f}/><Ship f={f}/><path d={`M ${180-p*80} 1300 L ${p<.3?40:110} ${p<.3?1650:1410}`} stroke="#bcb39b" strokeWidth="9"/><path d={`M ${180-p*80} 1300 L 250 1170`} stroke="#d5d7d0" strokeWidth="9"/></>;
 if(id===8) return <><Sea f={f} dawn/><Ship f={f} dawn/></>;
 if(id===9) return <><Sea f={f} dawn/><g transform="translate(0 -300)"><Ship f={f} dawn/></g><g transform="translate(0 120)" opacity=".8">{[280,440,620,790].map((x,i)=><g key={x} transform={`translate(${x} ${1370+(i%2)*30}) skewX(-12)`}><ellipse cy="-90" rx="35" ry="47" fill="#101d27"/><path d="M 0 -44 L 0 115 M 0 -15 L -45 35 M 0 -15 L 45 35 M 0 115 L -35 180 M 0 115 L 35 180" stroke="#101d27" strokeWidth="15" fill="none"/></g>)}</g></>;
 return <><Sea f={f}/><path d="M 0 1460 L 1080 1430 L 1080 1920 L 0 1920Z" fill="#4c413c"/><Ghost f={f} x={750} y={1250} scale={1.65} opacity={id===10?p*.5:.8}/><Pirate x={440} y={1510} scale={1.75} captain phase={f} mood="surprised"/><path d={`M 920 1060 Q 800 950 ${560} ${id===11?1010:1100}`} stroke="#bdcec3" strokeWidth="26" fill="none" opacity={id===11?1:p}/>{id===11&&<ellipse cx="560" cy="1010" rx="34" ry="20" fill="#c9d8ca"/>}</>;
}
export function Film(){
 const f=useCurrentFrame(); const {fps}=useVideoConfig();const t=f/fps;
 const scene=timing.scenes.find(s=>t>=s.start&&t<s.end)|| (t<.5?timing.scenes[0]:timing.scenes.at(-1));
 const p=Math.max(0,Math.min(1,(t-scene.start)/(scene.end-scene.start)));
 const caption=timing.captions.find(c=>t*1000>=c.startMs&&t*1000<c.endMs+65);
 const zoom=1+p*.055;
 return <AbsoluteFill style={{backgroundColor:'#0c151d'}}>
 <svg width="1080" height="1920" viewBox="0 0 1080 1920"><defs><radialGradient id="vignette"><stop offset="42%" stopColor="#000" stopOpacity="0"/><stop offset="100%" stopColor="#000" stopOpacity=".58"/></radialGradient></defs>
 <g transform={`translate(540 1000) scale(${zoom}) translate(-540 -1000)`}><Scene id={scene.id} f={f} p={p}/></g>
 {Array.from({length:19},(_,i)=><ellipse key={i} cx={(i*173+f*.7)%1250-80} cy={900+(i%5)*105+Math.sin(f*.015+i)*25} rx="160" ry="15" fill="#a6c0bf" opacity=".025"/>)}
 <rect width="1080" height="1920" fill="url(#vignette)"/>
 </svg>
 {caption&&<div style={{position:'absolute',top:1540,left:65,right:65,color:'white',fontFamily:'Arial',fontSize:47,fontWeight:700,textAlign:'center',whiteSpace:'nowrap',textShadow:'0 3px 8px #000, 0 1px 3px #000'}}>{caption.text}</div>}
 <Audio src={staticFile('pulau-terlarang/atmosphere.wav')} volume={.7}/>
 {timing.scenes.map(s=><Sequence key={s.id} from={Math.round(s.start*fps)} durationInFrames={Math.ceil((s.end-s.start)*fps)}><Audio src={staticFile(`pulau-terlarang/voice-en-${s.id}.mp3`)} volume={1}/></Sequence>)}
 <AbsoluteFill style={{backgroundColor:'#000',opacity:Math.max(interpolate(f,[0,15],[1,0],clamp),interpolate(t,[timing.duration-1,timing.duration],[0,1],clamp)),pointerEvents:'none'}}/>
 </AbsoluteFill>
}
registerRoot(()=> <Composition id="PulauTerlarang" component={Film} durationInFrames={Math.ceil(timing.duration*30)} fps={30} width={1080} height={1920}/>);
