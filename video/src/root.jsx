import React from 'react';
import { Composition } from 'remotion';
import { MejaServisPromo } from './video.jsx';

export function RemotionRoot() {
  return <Composition
    id="MejaServisPromo"
    component={MejaServisPromo}
    durationInFrames={1800}
    fps={30}
    width={720}
    height={1280}
  />;
}
