// Public content for The Lost Lantern, ported from the artifact. Safe to ship to player devices.
// Spoilers live in dm.ts, which only the DM view loads.
export const sceneSvg = `<svg viewBox="0 0 1200 560" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#08130f"/><stop offset="1" stop-color="#1e3b33"/></linearGradient>
      <radialGradient id="glow"><stop offset="0" stop-color="#ffd76a" stop-opacity=".75"/><stop offset=".35" stop-color="#ffb43a" stop-opacity=".25"/><stop offset="1" stop-color="#ffb43a" stop-opacity="0"/></radialGradient>
      <radialGradient id="mistH"><stop offset="0" stop-color="#cfd8d4" stop-opacity=".42"/><stop offset="1" stop-color="#cfd8d4" stop-opacity="0"/></radialGradient>
      <radialGradient id="moonH"><stop offset="0" stop-color="#f6efcf" stop-opacity=".35"/><stop offset="1" stop-color="#f6efcf" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="1200" height="560" fill="url(#sky)"/>
    <g id="stars" fill="#f6efcf"></g>
    <circle cx="1010" cy="110" r="120" fill="url(#moonH)"/>
    <circle cx="1010" cy="110" r="38" fill="#f3ecd0"/>
    <circle cx="996" cy="100" r="8" fill="#ddd3ae"/><circle cx="1022" cy="124" r="5" fill="#ddd3ae"/>
    <path d="M0 330 Q200 270 420 310 T840 290 T1200 300 V560 H0Z" fill="#14302a"/>
    <g id="farTrees" fill="#1c3d34"></g>
    <path d="M0 420 Q300 390 600 410 T1200 405 V560 H0Z" fill="#102520"/>
    <circle cx="600" cy="330" r="260" fill="url(#glow)"/>
    <g id="cots"></g>
    <rect x="583" y="372" width="34" height="140" fill="#3b4a44"/><rect x="583" y="372" width="10" height="140" fill="#53635c"/>
    <rect x="570" y="362" width="60" height="14" fill="#53635c"/>
    <path d="M572 300 h56 l-8 -20 h-40z" fill="#8a6424"/>
    <rect x="574" y="300" width="52" height="62" rx="4" fill="#c9973a"/>
    <rect x="582" y="306" width="36" height="50" rx="3" fill="#ffe08a"/>
    <path d="M600 318 q10 14 0 30 q-10 -16 0 -30z" fill="#fff6c8"/>
    <rect x="574" y="300" width="8" height="62" fill="#e7b75a"/>
    <path d="M590 280 q10 -18 20 0" fill="none" stroke="#8a6424" stroke-width="5"/>
    <path d="M0 500 Q600 470 1200 500 V560 H0Z" fill="#0b1a16"/>
    <g class="drift">
      <ellipse cx="140" cy="440" rx="260" ry="50" fill="url(#mistH)"/>
      <ellipse cx="520" cy="470" rx="300" ry="44" fill="url(#mistH)"/>
      <ellipse cx="960" cy="440" rx="300" ry="56" fill="url(#mistH)"/>
      <ellipse cx="1320" cy="470" rx="260" ry="46" fill="url(#mistH)"/>
      <ellipse cx="300" cy="360" rx="220" ry="34" fill="url(#mistH)"/>
      <ellipse cx="1080" cy="350" rx="240" ry="36" fill="url(#mistH)"/>
    </g>
  </svg>`;
export const mapSvg = `<svg viewBox="0 0 1000 700" aria-label="Map from Thornwick through the Mistwood to the Hollow Fen">
          <defs>
            <radialGradient id="mistM"><stop offset="0" stop-color="#cfd8d4" stop-opacity=".97"/><stop offset=".65" stop-color="#b9c4bf" stop-opacity=".85"/><stop offset="1" stop-color="#b9c4bf" stop-opacity="0"/></radialGradient>
            <radialGradient id="glowM"><stop offset="0" stop-color="#ffd76a" stop-opacity=".8"/><stop offset="1" stop-color="#ffb43a" stop-opacity="0"/></radialGradient>
            <linearGradient id="land" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c3a35"/><stop offset="1" stop-color="#21402f"/></linearGradient>
          </defs>
          <rect width="1000" height="700" fill="url(#land)"/>
          <g id="fen"></g>
          <path d="M1000 60 C860 160 900 300 780 380 S700 560 820 700" fill="none" stroke="#3f6f78" stroke-width="16" stroke-linecap="round"/>
          <path d="M1000 60 C860 160 900 300 780 380 S700 560 820 700" fill="none" stroke="#6aa0a6" stroke-width="4" stroke-linecap="round" opacity=".6"/>
          <g id="trees"></g>
          <path id="road" d="M500 590 C420 545 370 470 430 425 S610 350 565 290 S420 210 478 138" fill="none" stroke="#5a4a2e" stroke-width="10" stroke-linecap="round"/>
          <path id="trail" d="M500 590 C420 545 370 470 430 425 S610 350 565 290 S420 210 478 138" fill="none" stroke="#ffc94a" stroke-width="4" stroke-dasharray="1 0" stroke-linecap="round"/>
          <g id="town"></g>
          <g id="tower">
            <ellipse cx="480" cy="128" rx="38" ry="10" fill="#0c1a16" opacity=".6"/>
            <path d="M462 128 L468 60 L492 58 L500 128Z" fill="#4b5752"/><path d="M462 128 L468 60 L476 59 L472 128Z" fill="#66756f"/>
            <path d="M460 62 L480 30 L500 60Z" fill="#2c2438"/>
            <rect x="476" y="68" width="8" height="11" rx="2" fill="#ffc94a"/>
          </g>
          <g id="cloud"></g>
          <circle id="tokGlow" r="46" fill="url(#glowM)"/>
          <g id="tok"><circle r="13" fill="#ffc94a" stroke="#1b1607" stroke-width="3"/><path d="M0 -6 q5 6 0 12 q-5 -6 0 -12z" fill="#1b1607"/></g>
          <g transform="translate(905 615)" fill="none" stroke="#ffc94a" stroke-width="2" opacity=".8">
            <circle r="34"/><path d="M0 -44 L7 0 L0 44 L-7 0Z" fill="#ffc94a" fill-opacity=".25"/><path d="M-44 0 L0 7 L44 0 L0 -7Z"/>
          </g>
          <text x="905" y="560" text-anchor="middle" fill="#ffc94a" font-family="IM Fell English, serif" font-size="24">N</text>
        </svg>`;
export const towerSvg = `<svg viewBox="0 0 320 400" aria-label="Cut-away drawing of a crooked four-floor tower">
          <rect width="320" height="400" fill="#152c25" rx="12"/>
          <ellipse cx="160" cy="372" rx="140" ry="18" fill="#1f4a46"/>
          <path d="M80 370 L96 60 L232 54 L246 370Z" fill="#4b5752"/>
          <path d="M80 370 L96 60 L112 59 L100 370Z" fill="#66756f"/>
          <path d="M84 60 L164 6 L244 54Z" fill="#2c2438"/>
          <g stroke="#2a3330" stroke-width="5"><path d="M88 290 H242"/><path d="M92 210 H238"/><path d="M95 130 H235"/></g>
          <rect x="140" y="320" width="40" height="50" rx="20" fill="#2a2112"/>
          <path d="M120 300 h20 v28 h-20z" fill="#8a96a0"/><circle cx="130" cy="296" r="8" fill="#8a96a0"/>
          <rect x="118" y="240" width="30" height="20" fill="#7a5a32"/><rect x="190" y="230" width="24" height="34" fill="#a3713a"/>
          <path d="M120 200 L220 140" stroke="#7a5a32" stroke-width="10"/>
          <path d="M196 152 q10 -12 22 -6 l10 4 l-10 4 q-12 6 -22 -2z" fill="#1a1624"/>
          <circle cx="160" cy="96" r="44" fill="url(#glowM)"/>
          <rect x="146" y="80" width="28" height="40" rx="4" fill="#c9973a"/><rect x="151" y="86" width="18" height="28" rx="3" fill="#ffe08a"/>
          <rect x="196" y="160" width="16" height="22" rx="3" fill="#ffc94a"/>
          <g id="towerFog"><rect width="320" height="400" rx="12" fill="#b9c4bf" opacity=".92"/><ellipse cx="160" cy="200" rx="200" ry="160" fill="url(#mistM)"/></g>
        </svg>`;
export const shardSvg = `<svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="56" fill="url(#glowM)"/>
          <path d="M60 14 L86 52 L70 104 L40 96 L32 48Z" fill="#ffb43a"/>
          <path d="M60 14 L86 52 L62 60Z" fill="#ffe08a"/><path d="M60 14 L62 60 L32 48Z" fill="#ffd05a"/>
          <path d="M62 60 L70 104 L40 96Z" fill="#e08a2a"/>
        </svg>`;
export const faces = [
  {id: "bram", at: 1, name: "Old Bram", text: "Thornwick's lantern-keeper for forty years. Gentle, slow to speak, and hiding something that makes him sad.", svg: `<svg viewBox="0 0 200 150" aria-hidden="true"><circle class="sil" cx="100" cy="80" r="40" fill="#2c4a3f"/><circle cx="100" cy="70" r="34" fill="#e2b58f"/><path d="M68 78 q32 70 64 0 q-8 18 -32 20 q-24 -2 -32 -20z" fill="#eceae2"/><circle cx="88" cy="66" r="4" fill="#2a2112"/><circle cx="112" cy="66" r="4" fill="#2a2112"/><path d="M72 48 q28 -26 56 0" fill="#b9b6ac"/><circle cx="160" cy="108" r="24" fill="url(#glowM)"/><rect x="150" y="96" width="20" height="24" rx="3" fill="#c9973a"/></svg>`},
  {id: "snik", at: 1, name: "Snik", text: "A young goblin who stole a pie and got caught. Snik talks about Snik a lot. Snik saw something.", svg: `<svg viewBox="0 0 200 150" aria-hidden="true"><circle class="sil" cx="100" cy="80" r="40" fill="#2c4a3f"/><path d="M60 62 L22 40 L66 82Z M140 62 L178 40 L134 82Z" fill="#7fa04a"/><circle cx="100" cy="80" r="40" fill="#8fb456"/><circle cx="86" cy="74" r="8" fill="#fff6c8"/><circle cx="114" cy="74" r="8" fill="#fff6c8"/><circle cx="87" cy="75" r="4" fill="#1b1607"/><circle cx="113" cy="75" r="4" fill="#1b1607"/><path d="M84 100 q16 10 32 0" stroke="#1b1607" stroke-width="3" fill="none"/><path d="M96 102 v6 M106 102 v6" stroke="#fff" stroke-width="3"/></svg>`},
  {id: "pip", at: 2, name: "Pip", text: "A talking fox with one white ear. Wants news first, cheese second. Knows the forest paths.", svg: `<svg viewBox="0 0 200 150" aria-hidden="true"><circle class="sil" cx="100" cy="80" r="40" fill="#2c4a3f"/><path d="M62 70 L66 22 L92 56Z" fill="#d9661f"/><path d="M138 70 L134 22 L108 56Z" fill="#f4efe4"/><path d="M58 64 Q100 40 142 64 L100 128Z" fill="#e2762a"/><path d="M76 92 L100 128 L124 92 Q100 104 76 92Z" fill="#f4efe4"/><circle cx="100" cy="126" r="6" fill="#1b1607"/><circle cx="84" cy="76" r="5" fill="#1b1607"/><circle cx="116" cy="76" r="5" fill="#1b1607"/></svg>`},
  {id: "cinder", at: 3, name: "Cinder", text: "A black raven that always seems to be watching. It looks hungry, and a little lonely.", svg: `<svg viewBox="0 0 200 150" aria-hidden="true"><circle class="sil" cx="100" cy="80" r="40" fill="#2c4a3f"/><path d="M60 112 Q70 50 116 52 Q150 56 146 98 Q120 124 60 112Z" fill="#241f30"/><circle cx="128" cy="58" r="24" fill="#2c2438"/><path d="M150 56 L180 64 L150 70Z" fill="#4a4458"/><circle cx="134" cy="54" r="5" fill="#ffc94a"/><path d="M70 104 L36 128 L84 112Z" fill="#1a1624"/></svg>`},
  {id: "morwen", at: 4, name: "Morwen Vell", text: "The woman in the black feather cloak. Bram's apprentice, once. She took the lantern. Nobody knows why.", svg: `<svg viewBox="0 0 200 150" aria-hidden="true"><circle class="sil" cx="100" cy="80" r="40" fill="#2c4a3f"/><path d="M50 150 Q60 70 100 64 Q140 70 150 150Z" fill="#1c1826"/><path d="M50 150 L40 120 L60 128 L54 104 L74 112 Z M150 150 L160 120 L140 128 L146 104 L126 112Z" fill="#2c2438"/><circle cx="100" cy="56" r="26" fill="#d9b49a"/><path d="M72 56 Q74 20 100 24 Q126 20 128 56 Q118 36 100 38 Q82 36 72 56Z" fill="#3a2a22"/><circle cx="91" cy="58" r="3" fill="#1b1607"/><circle cx="109" cy="58" r="3" fill="#1b1607"/></svg>`},
];
export const floors = [{"n": 4, "t": "The top room", "d": "A golden light glows behind the door."}, {"n": 3, "t": "The winding stairs", "d": "Something with feathers keeps watch here."}, {"n": 2, "t": "The living rooms", "d": "A kitchen, hanging herbs and books. Someone lives here alone."}, {"n": 1, "t": "The front door", "d": "Something made of metal stands guard. The old walls have good handholds, though."}];
