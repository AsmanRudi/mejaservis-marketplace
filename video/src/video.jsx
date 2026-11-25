import React from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, Easing, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig
} from 'remotion';

const C = { coral:'#ed5b43', deep:'#c94732', ink:'#2b2625', muted:'#746864', paper:'#fff9f5', cream:'#fff0e9', sage:'#e8eee5', green:'#527158', line:'#eadbd4', white:'#fffdfa', gold:'#f4b544' };
const total = 1800;
const clamp = { extrapolateLeft:'clamp', extrapolateRight:'clamp' };
const rise = (frame, delay=0, distance=36) => interpolate(frame, [delay,delay+20], [distance,0], clamp);
const fade = (frame, delay=0) => interpolate(frame, [delay,delay+18], [0,1], clamp);
const scaleIn = (frame, delay=0) => interpolate(frame, [delay,delay+22], [.88,1], { ...clamp, easing:Easing.out(Easing.back(1.25)) });

function Brand({size=48, dark=false}) {
  return <div style={{display:'flex',alignItems:'center',gap:14}}>
    <Img src={staticFile('mejaservis-mark.svg')} style={{width:size,height:size,borderRadius:size*.28,boxShadow:'0 10px 30px #c9473224'}}/>
    <div style={{fontFamily:'Arial,sans-serif',fontWeight:800,fontSize:size*.66,letterSpacing:-1.8,color:dark?C.paper:C.ink}}>Meja<span style={{color:C.coral}}>Servis</span></div>
  </div>;
}

function Scene({children, dark=false, accent=false}) {
  const frame=useCurrentFrame();
  const bg=dark?'#282322':C.paper;
  return <AbsoluteFill style={{background:bg,color:dark?C.paper:C.ink,fontFamily:'Arial,Helvetica,sans-serif',overflow:'hidden'}}>
    <AbsoluteFill style={{opacity:dark?.13:.25,backgroundImage:`radial-gradient(${dark?'#ffe4d7':'#e9d9d1'} 1px,transparent 1px)`,backgroundSize:'30px 30px',maskImage:'linear-gradient(to bottom,black,transparent 78%)'}}/>
    <div style={{position:'absolute',width:500,height:500,borderRadius:'50%',background:accent?C.coral:'#ed5b4314',filter:'blur(90px)',opacity:dark?.18:.10,top:-240,left:interpolate(frame,[0,150],[280,80],clamp)}}/>
    {children}
  </AbsoluteFill>;
}

function Eyebrow({children,dark=false}) { return <div style={{fontSize:17,fontWeight:800,letterSpacing:3,color:dark?'#ffc2ad':C.deep,textTransform:'uppercase'}}>{children}</div>; }
function Pill({children,icon='✦'}) { return <div style={{display:'inline-flex',alignItems:'center',gap:10,padding:'12px 18px',borderRadius:99,background:C.white,border:`1px solid ${C.line}`,fontSize:17,fontWeight:700,color:C.green,boxShadow:'0 12px 30px #39251d12'}}><span style={{color:C.coral}}>{icon}</span>{children}</div>; }
function Card({children,style={}}) { return <div style={{background:C.white,border:`1px solid ${C.line}`,borderRadius:26,boxShadow:'0 20px 50px #3b2a2110',...style}}>{children}</div>; }

function Opening() {
  const f=useCurrentFrame();
  const s=useVideoConfig();
  const p=spring({frame:f-8,fps:s.fps,config:{damping:15,stiffness:105}});
  return <Scene accent>
    <div style={{position:'absolute',top:92,left:56,right:56,display:'flex',justifyContent:'space-between',alignItems:'center',opacity:fade(f)}}><Brand size={45}/><span style={{fontSize:16,fontWeight:700,letterSpacing:2,color:C.muted}}>PADANG · SUMATERA BARAT</span></div>
    <div style={{position:'absolute',top:260,left:0,right:0,textAlign:'center',transform:`translateY(${(1-p)*38}px)`,opacity:p}}>
      <div style={{margin:'0 auto 38px',width:146,height:146,borderRadius:42,background:C.white,display:'grid',placeItems:'center',boxShadow:'0 24px 64px #7f38271e',transform:`scale(${.82+p*.18})`}}><Img src={staticFile('mejaservis-mark.svg')} style={{width:104,height:104}}/></div>
      <Eyebrow>Perhatian untuk perangkat Anda</Eyebrow>
      <div style={{margin:'26px auto 0',maxWidth:620,fontWeight:800,fontSize:72,lineHeight:1.04,letterSpacing:-3.5}}>Servis lebih tenang,<br/><span style={{color:C.coral,fontStyle:'italic'}}>sejak awal.</span></div>
      <div style={{margin:'28px auto 0',fontSize:25,color:C.muted}}>Kenalkan, MejaServis.</div>
    </div>
    <div style={{position:'absolute',bottom:86,left:0,right:0,textAlign:'center',fontSize:16,color:C.muted,opacity:fade(f,48)}}>Cerita masalahnya. Kami bantu langkah berikutnya.</div>
    <div style={{position:'absolute',width:340,height:340,border:`1px solid ${C.coral}28`,borderRadius:'50%',top:195,left:190,transform:`scale(${interpolate(f,[0,150],[.7,1.2],clamp)})`,opacity:interpolate(f,[0,30,150],[0,.4,0],clamp)}}/>
  </Scene>;
}

function Problem() {
  const f=useCurrentFrame();
  return <Scene dark>
    <div style={{position:'absolute',top:90,left:56}}><Brand size={42} dark/></div>
    <div style={{position:'absolute',top:218,left:58,right:58}}>
      <Eyebrow dark>Perangkat penting untuk keseharian</Eyebrow>
      <div style={{marginTop:22,fontWeight:800,fontSize:62,lineHeight:1.07,letterSpacing:-2}}>Saat ada masalah,<br/><span style={{color:'#ff9d83'}}>jangan hadapi sendiri.</span></div>
      <div style={{marginTop:24,fontSize:23,lineHeight:1.55,color:'#dfd3ce'}}>Layar retak, sulit mengisi daya, atau laptop terasa lambat?</div>
    </div>
    <div style={{position:'absolute',left:105,top:640,width:510,height:420,borderRadius:38,background:'linear-gradient(145deg,#fff8f2,#f3e8df)',border:'1px solid #ffffff44',boxShadow:'0 38px 80px #0005',transform:`translateY(${rise(f,6)}px) rotate(-3deg)`,opacity:fade(f,5)}}>
      <div style={{position:'absolute',inset:24,borderRadius:27,background:'linear-gradient(135deg,#f4e2d9,#d8e2d7)',display:'grid',placeItems:'center'}}>
        <div style={{width:185,height:275,borderRadius:36,border:'12px solid #3d3937',background:'linear-gradient(135deg,#f7d5c8,#fff7f0 45%,#d8e8dc)',position:'relative',boxShadow:'0 22px 42px #55413a42'}}>
          <div style={{position:'absolute',top:12,left:'50%',transform:'translateX(-50%)',width:52,height:8,borderRadius:9,background:'#3d3937'}}/>
          <div style={{position:'absolute',inset:'45px 20px 22px',borderRadius:18,background:'linear-gradient(150deg,#f8eee8,#f3c4b2)'}}/>
          <svg style={{position:'absolute',inset:0}} viewBox="0 0 185 275"><path d="M80 82 100 117 75 147 106 178 94 205" fill="none" stroke="#cf6655" strokeWidth="3"/><path d="m100 117 35-15m-60 45-25 10m56 6 26 18" fill="none" stroke="#cf6655" strokeWidth="2"/></svg>
        </div>
      </div>
      <div style={{position:'absolute',bottom:27,left:28,right:28,textAlign:'center',fontWeight:700,fontSize:19,color:C.ink}}>Kami bantu mulai dari keluhannya.</div>
    </div>
    <div style={{position:'absolute',left:80,top:1078,display:'flex',gap:12,opacity:fade(f,22)}}><Pill icon="⌁">HP & laptop</Pill><Pill icon="✓">Teknisi terverifikasi</Pill></div>
  </Scene>;
}

function TellUs() {
  const f=useCurrentFrame();
  const s=useVideoConfig();
  return <Scene>
    <div style={{position:'absolute',top:92,left:56}}><Brand size={42}/></div>
    <div style={{position:'absolute',top:232,left:58,right:58}}><Eyebrow>01 · Ceritakan masalahnya</Eyebrow><div style={{marginTop:22,fontSize:60,fontWeight:800,lineHeight:1.08,letterSpacing:-2.4}}>Mulai dari yang<br/><span style={{color:C.coral}}>Anda rasakan.</span></div><div style={{marginTop:24,fontSize:22,lineHeight:1.5,color:C.muted}}>Pilih perangkat, jelaskan gejala, dan tentukan cara servis yang nyaman.</div></div>
    <Card style={{position:'absolute',left:54,right:54,bottom:154,padding:28,transform:`translateY(${rise(f,5)}px) scale(${scaleIn(f,2)})`,opacity:fade(f,4)}}>
      <div style={{display:'flex',alignItems:'center',gap:18}}><div style={{width:58,height:58,borderRadius:18,background:C.cream,display:'grid',placeItems:'center',fontSize:30}}>📱</div><div><div style={{fontSize:15,fontWeight:800,letterSpacing:1.4,color:C.deep}}>PERMINTAAN SERVIS</div><div style={{fontSize:22,fontWeight:750,marginTop:6}}>Apa kendala perangkat Anda?</div></div></div>
      <div style={{marginTop:22,padding:'18px 20px',borderRadius:18,background:'#f7f2ee',fontSize:19,color:'#6d625d',lineHeight:1.45}}>Contoh: HP saya sulit mengisi daya sejak pagi…</div>
      <div style={{display:'flex',gap:12,marginTop:18}}>{['HP','Laptop','Tablet'].map((x,i)=><div key={x} style={{padding:'10px 17px',borderRadius:99,border:`1px solid ${i===0?C.coral:C.line}`,color:i===0?C.deep:C.muted,fontWeight:700,fontSize:17,background:i===0?'#fff0e9':C.white}}>{x}</div>)}</div>
      <div style={{marginTop:22,height:54,borderRadius:15,background:C.coral,color:'#fff',display:'grid',placeItems:'center',fontWeight:800,fontSize:18,boxShadow:'0 12px 22px #ed5b4330'}}>Lanjutkan <span style={{position:'absolute',right:84,fontSize:23}}>→</span></div>
    </Card>
    <div style={{position:'absolute',left:0,right:0,bottom:70,textAlign:'center',fontSize:16,color:C.muted,opacity:fade(f,17)}}>Sederhana, jelas, dan bisa dipantau dari akun Anda.</div>
    <div style={{position:'absolute',right:53,top:190,width:74,height:74,borderRadius:24,background:C.sage,display:'grid',placeItems:'center',fontSize:30,transform:`rotate(${interpolate(f,[0,240],[0,8],clamp)}deg)`}}>✦</div>
  </Scene>;
}

function Steps() {
  const f=useCurrentFrame();
  const rows=[['01','Ceritakan keluhan','Pilih perangkat dan metode servis.'],['02','Teknisi memeriksa','Diagnosis dan estimasi dijelaskan.'],['03','Setujui sebelum mulai','Pengerjaan dimulai setelah Anda setuju.']];
  return <Scene dark>
    <div style={{position:'absolute',top:92,left:56}}><Brand size={42} dark/></div>
    <div style={{position:'absolute',top:226,left:58,right:58}}><Eyebrow dark>02 · Proses yang transparan</Eyebrow><div style={{marginTop:22,fontSize:60,fontWeight:800,lineHeight:1.08,letterSpacing:-2.4}}>Jelas di setiap<br/><span style={{color:'#ff9d83'}}>langkah.</span></div></div>
    <div style={{position:'absolute',left:64,right:64,top:505,height:490,borderLeft:'2px solid #ffb19c50'}}/>
    {rows.map(([num,title,description],i)=>{
      const delay=12+i*20;
      const y=535+i*184;
      return <div key={num} style={{position:'absolute',left:38,right:38,top:y,display:'flex',alignItems:'center',gap:20,opacity:fade(f,delay),transform:`translateY(${rise(f,delay)}px)`}}>
        <div style={{width:54,height:54,borderRadius:18,background:C.coral,color:'#fff',display:'grid',placeItems:'center',fontWeight:800,fontSize:18,flexShrink:0,boxShadow:'0 9px 25px #ed5b4340'}}>{num}</div>
        <Card style={{flex:1,padding:'24px 25px',background:'#342e2d',borderColor:'#514744',color:C.paper}}><div style={{fontSize:24,fontWeight:800}}>{title}</div><div style={{marginTop:8,fontSize:18,lineHeight:1.4,color:'#d8cbc5'}}>{description}</div></Card>
      </div>;
    })}
    <div style={{position:'absolute',bottom:87,left:0,right:0,textAlign:'center',fontSize:18,color:'#d8cbc5',opacity:fade(f,65)}}>Estimasi disetujui pelanggan sebelum perbaikan dimulai.</div>
  </Scene>;
}

function Trust() {
  const f=useCurrentFrame();
  const facts=[['✓','Teknisi terverifikasi','Profil mitra ditinjau sebelum menerima pekerjaan.'],['Rp','Biaya transparan','Rincian penawaran menunggu persetujuan Anda.'],['30+','Garansi tercatat','Ketentuan servis disimpan di akun.']];
  return <Scene accent>
    <div style={{position:'absolute',top:92,left:56}}><Brand size={42}/></div>
    <div style={{position:'absolute',top:245,left:58,right:58,textAlign:'center'}}><Eyebrow>03 · Perhatian yang bisa dipercaya</Eyebrow><div style={{marginTop:22,fontSize:57,fontWeight:800,lineHeight:1.08,letterSpacing:-2.2}}>Perangkat Anda<br/><span style={{color:C.coral,fontStyle:'italic'}}>ditangani dengan baik.</span></div></div>
    <div style={{position:'absolute',top:535,left:64,right:64,display:'flex',flexDirection:'column',gap:18}}>
      {facts.map(([icon,title,copy],i)=>{const d=12+i*13;return <Card key={title} style={{padding:23,display:'flex',gap:18,alignItems:'center',opacity:fade(f,d),transform:`translateY(${rise(f,d)}px)`}}>
        <div style={{width:57,height:57,borderRadius:18,background:i===1?'#fff3df':C.sage,color:i===1?'#a7741f':C.green,display:'grid',placeItems:'center',fontSize:icon==='30+'?17:25,fontWeight:800,flexShrink:0}}>{icon}</div>
        <div><div style={{fontWeight:800,fontSize:23}}>{title}</div><div style={{marginTop:7,fontSize:17,color:C.muted,lineHeight:1.4}}>{copy}</div></div>
      </Card>})}
    </div>
    <div style={{position:'absolute',bottom:86,left:0,right:0,textAlign:'center',fontSize:17,color:C.muted,opacity:fade(f,48)}}>Perhatian dari awal hingga perangkat kembali ke tangan Anda.</div>
  </Scene>;
}

function Marketplace() {
  const f=useCurrentFrame();
  const items=[['📱','Perangkat pilihan','Seller lokal'],['🔋','Aksesori','Pilihan tepercaya'],['🛡️','Belanja lebih tenang','Info jelas']];
  return <Scene>
    <div style={{position:'absolute',top:92,left:56}}><Brand size={42}/></div>
    <div style={{position:'absolute',top:238,left:58,right:58}}><Eyebrow>04 · Marketplace lokal</Eyebrow><div style={{marginTop:22,fontSize:59,fontWeight:800,lineHeight:1.08,letterSpacing:-2.5}}>Yang dibutuhkan.<br/><span style={{color:C.coral}}>Dari seller tepercaya.</span></div><div style={{marginTop:22,fontSize:21,lineHeight:1.48,color:C.muted}}>Perangkat dan aksesori pilihan dari seller lokal di Padang.</div></div>
    <div style={{position:'absolute',top:620,left:56,right:56,display:'flex',flexDirection:'column',gap:16}}>{items.map(([icon,title,sub],i)=>{const d=10+i*10;return <Card key={title} style={{display:'flex',alignItems:'center',gap:17,padding:21,opacity:fade(f,d),transform:`translateX(${interpolate(f,[d,d+24],[50,0],clamp)}px)`}}>
      <div style={{width:68,height:68,borderRadius:20,background:i===1?'#fff1df':C.sage,display:'grid',placeItems:'center',fontSize:31}}>{icon}</div><div style={{flex:1}}><div style={{fontSize:21,fontWeight:800}}>{title}</div><div style={{fontSize:16,color:C.muted,marginTop:6}}>{sub}</div></div><span style={{fontSize:25,color:C.coral}}>↗</span>
    </Card>})}</div>
    <div style={{position:'absolute',bottom:88,left:0,right:0,textAlign:'center',fontSize:17,color:C.muted,opacity:fade(f,40)}}>Belanja dan servis, terhubung dalam satu tempat.</div>
  </Scene>;
}

function Ending() {
  const f=useCurrentFrame();
  const s=useVideoConfig();
  const p=spring({frame:f-5,fps:s.fps,config:{damping:14,stiffness:90}});
  return <Scene dark accent>
    <div style={{position:'absolute',top:100,left:0,right:0,display:'flex',justifyContent:'center',opacity:fade(f)}}><Brand size={48} dark/></div>
    <div style={{position:'absolute',top:330,left:50,right:50,textAlign:'center',opacity:p,transform:`translateY(${(1-p)*32}px)`}}>
      <div style={{fontSize:17,fontWeight:800,letterSpacing:3,color:'#ffc2ad'}}>MEJASERVIS PADANG</div>
      <div style={{marginTop:30,fontSize:65,lineHeight:1.06,fontWeight:800,letterSpacing:-3}}>Peduli pada<br/><span style={{color:'#ff9d83',fontStyle:'italic'}}>perangkat Anda.</span></div>
      <div style={{margin:'26px auto 0',maxWidth:510,fontSize:22,lineHeight:1.5,color:'#dfd3ce'}}>Ceritakan kebutuhan servis Anda. Kami bantu dengan langkah yang jelas.</div>
    </div>
    <div style={{position:'absolute',top:735,left:92,right:92,borderRadius:28,padding:23,background:'#ffffff12',border:'1px solid #ffffff22',display:'flex',alignItems:'center',gap:17,opacity:fade(f,12),transform:`scale(${scaleIn(f,10)})`}}>
      <div style={{width:58,height:58,borderRadius:18,background:C.coral,display:'grid',placeItems:'center',color:'#fff',fontSize:25}}>→</div>
      <div><div style={{fontSize:17,fontWeight:800,color:'#ffc2ad'}}>MULAI DARI SINI</div><div style={{fontSize:21,fontWeight:700,marginTop:5}}>Ceritakan keluhan perangkat</div></div>
    </div>
    <div style={{position:'absolute',bottom:110,left:0,right:0,textAlign:'center',fontSize:15,color:'#cdbfba'}}>Servis HP & laptop · Teknisi lokal · Marketplace pilihan</div>
    <div style={{position:'absolute',bottom:57,left:0,right:0,textAlign:'center',fontSize:15,color:'#988984'}}>Dibuat dengan perhatian · 2026</div>
  </Scene>;
}

export function MejaServisPromo() {
  return <AbsoluteFill>
    <Audio src={staticFile('mejaservis-ambient.wav')} volume={0.16}/>
    <Sequence from={0} durationInFrames={150}><Opening/></Sequence>
    <Sequence from={150} durationInFrames={240}><Problem/></Sequence>
    <Sequence from={390} durationInFrames={240}><TellUs/></Sequence>
    <Sequence from={630} durationInFrames={360}><Steps/></Sequence>
    <Sequence from={990} durationInFrames={300}><Trust/></Sequence>
    <Sequence from={1290} durationInFrames={240}><Marketplace/></Sequence>
    <Sequence from={1530} durationInFrames={270}><Ending/></Sequence>
    <Progress/>
  </AbsoluteFill>;
}

function Progress() {
  const frame=useCurrentFrame();
  const width=interpolate(frame,[0,total],[0,720],clamp);
  return <div style={{position:'absolute',left:0,right:0,bottom:0,height:5,background:'#ed5b4322'}}><div style={{height:'100%',width,background:C.coral}}/></div>;
}
