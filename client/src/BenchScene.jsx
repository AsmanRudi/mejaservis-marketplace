// Gambar meja servis di pembuka halaman toko. Hanya hiasan, jadi disembunyikan dari pembaca layar.
export function BenchScene() {
  return (
    <svg className="bench" viewBox="0 0 680 500" aria-hidden="true">
      <defs>
        <radialGradient id="bench-glow">
          <stop offset="0" stopColor="#4fe0a0" stopOpacity=".34" />
          <stop offset="1" stopColor="#4fe0a0" stopOpacity="0" />
        </radialGradient>
        <clipPath id="bench-handle">
          <rect x="434" y="6" width="36" height="78" rx="13" />
        </clipPath>
      </defs>
      <ellipse cx="350" cy="260" rx="340" ry="240" fill="url(#bench-glow)" />

      {/* Alat yang tergantung */}
      <rect x="40" y="38" width="318" height="10" rx="5" fill="#1f7a55" />
      <g className="bench-swing" style={{ transformOrigin: '86px 43px' }}>
        <circle cx="86" cy="44" r="5" fill="#f5c22b" />
        <path d="M83 56 L74 148 Q86 160 98 148 L89 56 Z" fill="none" stroke="#dcf9ea" strokeWidth="6" strokeLinejoin="round" />
        <path d="M80 150 L85 172 M92 150 L87 172" stroke="#dcf9ea" strokeWidth="5" strokeLinecap="round" />
      </g>
      <g className="bench-swing" style={{ transformOrigin: '160px 43px', animationDelay: '-1.4s' }}>
        <circle cx="160" cy="44" r="5" fill="#f5c22b" />
        <path d="M149 60 Q138 104 157 124 M171 60 Q182 104 163 124" fill="none" stroke="#f5c22b" strokeWidth="12" strokeLinecap="round" />
        <circle cx="160" cy="129" r="9" fill="#dcf9ea" />
        <path d="M152 134 L155 168 L159 168 L159 138 Z M168 134 L165 168 L161 168 L161 138 Z" fill="#dcf9ea" />
      </g>
      <g className="bench-swing" style={{ transformOrigin: '236px 43px', animationDelay: '-2.6s' }}>
        <circle cx="236" cy="44" r="5" fill="#f5c22b" />
        <path
          d="M229 82 L229 146 A17 17 0 1 0 243 146 L243 82 A17 17 0 0 0 248 56 L248 69 L236 75 L224 69 L224 56 A17 17 0 0 0 229 82 Z"
          fill="#b9d9ca"
        />
        <circle cx="236" cy="161" r="7" fill="#0d4a34" />
      </g>
      <g className="bench-swing" style={{ transformOrigin: '312px 43px', animationDelay: '-.7s' }}>
        <circle cx="312" cy="44" r="5" fill="#f5c22b" />
        <rect x="303" y="56" width="18" height="62" rx="8" fill="#13935f" />
        <path d="M307 116 L317 116 L315 164 L309 164 Z" fill="#dcf9ea" />
      </g>

      {/* Laptop yang sedang diperiksa */}
      <rect x="62" y="206" width="262" height="176" rx="14" fill="#04150e" />
      <rect x="73" y="217" width="240" height="154" rx="6" fill="#f5faf7" />
      <circle cx="193" cy="272" r="32" fill="#dcf9ea" />
      <g className="bench-gear" style={{ transformOrigin: '193px 272px' }}>
        {[0, 45, 90, 135].map((turn) => (
          <rect key={turn} x="188" y="251" width="10" height="42" rx="3" fill="#0a7a4f" transform={`rotate(${turn} 193 272)`} />
        ))}
        <circle cx="193" cy="272" r="15" fill="#0a7a4f" />
        <circle cx="193" cy="272" r="7" fill="#dcf9ea" />
      </g>
      <rect x="113" y="328" width="160" height="14" rx="7" fill="#d5e5dc" />
      <rect className="bench-progress" x="113" y="328" width="160" height="14" rx="7" fill="#f5c22b" />
      <path d="M34 382 H352 L344 396 Q342 400 336 400 H50 Q44 400 42 396 Z" fill="#c5d6cd" />
      <rect x="160" y="382" width="66" height="6" rx="3" fill="#8fa79b" />

      {/* HP terbuka */}
      <rect x="392" y="166" width="124" height="234" rx="20" fill="#04150e" stroke="#8fb7a4" strokeWidth="4" />
      <rect x="406" y="182" width="42" height="44" rx="9" fill="#17553e" />
      <circle cx="427" cy="204" r="13" fill="#04150e" stroke="#8fb7a4" strokeWidth="4" />
      <rect x="456" y="182" width="46" height="62" rx="6" fill="#13935f" />
      <path d="M464 194 H494 M464 206 H484 M464 218 H494 M464 230 H478" stroke="#dcf9ea" strokeWidth="3" strokeLinecap="round" />
      <rect x="406" y="254" width="96" height="104" rx="8" fill="#f5c22b" />
      <path d="M458 274 L440 310 H454 L449 338 L470 300 H456 Z" fill="#2a1c02" />
      <rect x="430" y="370" width="48" height="16" rx="5" fill="#17553e" />
      {[[402, 176], [506, 176], [402, 390], [506, 390]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="4" fill="#dcf9ea" />
      ))}

      {/* Layar baru dipasang */}
      <g className="bench-glass">
        <rect x="392" y="166" width="124" height="234" rx="20" fill="#0d5b3e" stroke="#dcf9ea" strokeWidth="4" />
        <rect x="436" y="177" width="36" height="8" rx="4" fill="#04150e" />
        <path
          className="bench-crack"
          d="M398 236 L432 254 L424 286 L462 306 L510 292 M432 254 L470 226 L512 236 M462 306 L452 346 L478 392 M424 286 L398 318"
          fill="none"
          stroke="#dcf9ea"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <g className="bench-done">
          <circle cx="454" cy="284" r="34" fill="#f5c22b" />
          <path d="M438 285 L450 297 L471 273" fill="none" stroke="#2a1c02" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>

      {/* Obeng */}
      <g className="bench-driver">
        <rect x="448" y="82" width="8" height="66" fill="#dcf9ea" />
        <path d="M448 146 H456 L454 160 H450 Z" fill="#b9d9ca" />
        <rect x="434" y="6" width="36" height="78" rx="13" fill="#f5c22b" />
        <g clipPath="url(#bench-handle)">
          <g className="bench-grip">
            {[422, 434, 446, 458, 470].map((x) => (
              <rect key={x} x={x} y="18" width="5" height="54" rx="2.5" fill="#b98a08" />
            ))}
          </g>
        </g>
      </g>

      {/* Alat ukur */}
      <path d="M622 330 C622 280 560 300 560 350 S540 392 516 384" fill="none" stroke="#f5c22b" strokeWidth="4" strokeLinecap="round" />
      <rect x="586" y="308" width="74" height="92" rx="12" fill="#13935f" />
      <rect x="596" y="318" width="54" height="28" rx="5" fill="#dcf9ea" />
      <path className="bench-pulse" d="M601 332 H612 L617 323 L624 341 L629 332 H645" fill="none" stroke="#0a7a4f" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="623" cy="372" r="15" fill="#0a2a1e" />
      <path d="M623 372 L631 362" stroke="#f5c22b" strokeWidth="4" strokeLinecap="round" />

      {/* Meja */}
      <rect x="8" y="400" width="664" height="20" rx="8" fill="#dcf9ea" />
      <rect x="40" y="420" width="600" height="80" fill="#0d4a34" />
      <rect x="62" y="436" width="262" height="64" rx="8" fill="#13664a" />
      <rect x="356" y="436" width="262" height="64" rx="8" fill="#13664a" />
      <rect x="166" y="456" width="54" height="9" rx="4.5" fill="#f5c22b" />
      <rect x="460" y="456" width="54" height="9" rx="4.5" fill="#f5c22b" />
    </svg>
  );
}
