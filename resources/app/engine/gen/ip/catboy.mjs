// IP 角色：猫耳帽男孩（SVG）。换角色时复制本文件，保留这些 id：
// ip-body ip-armL ip-armR ip-finger ip-head ip-eyeL ip-eyeR（内含 .open .shut .joy） ip-browL ip-browR ip-mouth（内含 .smile .talk .grin） ip-sign ip-signt
// 关节位置：左臂绕 (128,324) 转，右臂绕 (272,324) 转，头绕 (200,300) 转；画布 400×460，人站在画布底部。
export const name = "猫耳帽男孩";
export const svg = (C) => `
        <ellipse cx="200" cy="452" rx="120" ry="12" fill="rgba(60,20,10,.14)"/>
        <g id="ip-body">
          <path d="M122 336 Q122 300 162 296 L238 296 Q278 300 278 336 L290 462 L110 462 Z" fill="#34405E"/>
          <rect x="156" y="392" width="88" height="44" rx="14" fill="#2A3450"/>
          <path d="M182 300 L180 352" stroke="#F2F0EE" stroke-width="5" stroke-linecap="round"/><circle cx="180" cy="356" r="5" fill="#F2F0EE"/>
          <path d="M218 300 L220 352" stroke="#F2F0EE" stroke-width="5" stroke-linecap="round"/><circle cx="220" cy="356" r="5" fill="#F2F0EE"/>
          <g id="ip-armL">
            <rect x="112" y="318" width="32" height="84" rx="16" fill="#34405E"/>
            <rect x="110" y="390" width="36" height="18" rx="8" fill="#F2F0EE"/>
            <rect id="ip-finger" x="123" y="420" width="10" height="22" rx="5" fill="#FCDCC6" opacity="0"/>
            <circle cx="128" cy="420" r="16" fill="#FCDCC6"/>
          </g>
          <g id="ip-armR">
            <rect x="256" y="318" width="32" height="84" rx="16" fill="#34405E"/>
            <rect x="254" y="390" width="36" height="18" rx="8" fill="#F2F0EE"/>
            <circle cx="272" cy="420" r="16" fill="#FCDCC6"/>
          </g>
          <g id="ip-head">
            <polygon points="74,150 96,34 166,92" fill="#EDEAE6" stroke="#CFC8C0" stroke-width="3" stroke-linejoin="round"/>
            <polygon points="96,128 106,62 146,94" fill="#F6B3A6"/>
            <polygon points="326,150 304,34 234,92" fill="#EDEAE6" stroke="#CFC8C0" stroke-width="3" stroke-linejoin="round"/>
            <polygon points="304,128 294,62 254,94" fill="#F6B3A6"/>
            <ellipse cx="200" cy="196" rx="152" ry="130" fill="#EDEAE6" stroke="#CFC8C0" stroke-width="3"/>
            <circle cx="178" cy="92" r="6" fill="#2A2230"/><circle cx="222" cy="92" r="6" fill="#2A2230"/>
            <path d="M186 104 q7 9 14 0 q7 9 14 0" stroke="#2A2230" stroke-width="3.5" fill="none" stroke-linecap="round"/>
            <ellipse cx="200" cy="240" rx="114" ry="90" fill="#FDDCC8"/>
            <path d="M88 222 Q90 152 200 146 Q310 152 312 222 L298 204 L284 226 L266 198 L246 218 L226 192 L206 216 L186 192 L166 218 L146 196 L128 224 L112 200 L98 226 Z" fill="#23232C"/>
            <path d="M66 206 Q200 116 334 206 Q340 176 322 156 Q200 92 78 156 Q60 176 66 206 Z" fill="#EDEAE6" stroke="#CFC8C0" stroke-width="3" stroke-linejoin="round"/>
            <path d="M70 196 Q58 262 96 306 L112 298 Q92 252 98 208 Z" fill="#EDEAE6" stroke="#CFC8C0" stroke-width="3" stroke-linejoin="round"/>
            <path d="M330 196 Q342 262 304 306 L288 298 Q308 252 302 208 Z" fill="#EDEAE6" stroke="#CFC8C0" stroke-width="3" stroke-linejoin="round"/>
            <path id="ip-browL" d="M146 232 Q160 226 174 232" stroke="#23232C" stroke-width="4" fill="none" stroke-linecap="round"/>
            <path id="ip-browR" d="M226 232 Q240 226 254 232" stroke="#23232C" stroke-width="4" fill="none" stroke-linecap="round"/>
            <g id="ip-eyeL" transform="translate(160 256)">
              <g class="open"><ellipse rx="12" ry="15" fill="#2A2230"/><circle cx="-4" cy="-6" r="4.2" fill="#fff"/><circle cx="4" cy="5" r="2" fill="#fff" opacity=".7"/></g>
              <path class="shut" d="M-13 2 Q0 10 13 2" stroke="#2A2230" stroke-width="4" fill="none" stroke-linecap="round" opacity="0"/>
              <path class="joy" d="M-13 5 Q0 -9 13 5" stroke="#2A2230" stroke-width="4.5" fill="none" stroke-linecap="round" opacity="0"/>
            </g>
            <g id="ip-eyeR" transform="translate(240 256)">
              <g class="open"><ellipse rx="12" ry="15" fill="#2A2230"/><circle cx="-4" cy="-6" r="4.2" fill="#fff"/><circle cx="4" cy="5" r="2" fill="#fff" opacity=".7"/></g>
              <path class="shut" d="M-13 2 Q0 10 13 2" stroke="#2A2230" stroke-width="4" fill="none" stroke-linecap="round" opacity="0"/>
              <path class="joy" d="M-13 5 Q0 -9 13 5" stroke="#2A2230" stroke-width="4.5" fill="none" stroke-linecap="round" opacity="0"/>
            </g>
            <ellipse cx="126" cy="288" rx="19" ry="10" fill="#F59A93" opacity=".55"/>
            <ellipse cx="274" cy="288" rx="19" ry="10" fill="#F59A93" opacity=".55"/>
            <g id="ip-mouth" transform="translate(200 300)">
              <path class="smile" d="M-12 -2 Q0 8 12 -2" stroke="#6B2B2B" stroke-width="4" fill="none" stroke-linecap="round"/>
              <g class="talk" opacity="0"><ellipse rx="13" ry="11" fill="#7A2E2E"/><ellipse cy="5" rx="7" ry="4" fill="#E07A7A"/></g>
              <path class="grin" d="M-19 -4 Q0 22 19 -4 Z" fill="#7A2E2E" opacity="0"/>
            </g>
          </g>
          <g id="ip-sign" opacity="0">
            <line x1="312" y1="238" x2="326" y2="108" stroke="#8B5E3C" stroke-width="7" stroke-linecap="round"/>
            <rect x="250" y="14" width="150" height="96" rx="14" fill="#fff" stroke="${C.main}" stroke-width="6"/>
            <text id="ip-signt" x="325" y="76" text-anchor="middle" font-size="38" font-weight="900" fill="${C.main}" font-family="NotoSC">第1章</text>
          </g>
        </g>
        <text id="ip-q" x="44" y="96" font-size="76" font-weight="900" fill="${C.main}" font-family="NotoSC" opacity="0">?</text>
        <text id="ip-ex" x="40" y="100" font-size="84" font-weight="900" fill="${C.main}" font-family="NotoSC" opacity="0">!</text>
        <g id="ip-spk" opacity="0" fill="#F2B233">
          <path d="M60 120 l6 16 16 6 -16 6 -6 16 -6 -16 -16 -6 16 -6z"/>
          <path d="M350 170 l4 11 11 4 -11 4 -4 11 -4 -11 -11 -4 11 -4z"/>
          <path d="M330 40 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z"/>
        </g>
`;
