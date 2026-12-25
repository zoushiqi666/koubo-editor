// 内置小人：帽帽（SVG，来自作者自己的形象）。文件名沿用 catboy：老工程里存的就是这个名字。换角色时保留这些 id：
// ip-body ip-armL ip-armR ip-finger ip-head ip-eyeL ip-eyeR（内含 .open .shut .joy） ip-browL ip-browR ip-mouth（内含 .smile .talk .grin） ip-sign ip-signt
// 关节位置：左臂绕 (128,324) 转，右臂绕 (272,324) 转（外面各套了一层平移，把肩膀挪到毛衣上），头绕 (200,300) 转；画布 400×460，人站在画布底部。
export const name = "帽帽";
export const svg = (C) => `
        <ellipse cx="200" cy="452" rx="96" ry="10" fill="rgba(60,20,10,.14)"/>
        <g id="ip-body">
          <g transform="translate(200 256) scale(.909) translate(-256 -284)"><path d="M152 196 C128 262 124 350 136 424 L152 414 L166 428 L180 414 L332 414 L346 428 L360 414 L376 424 C388 350 384 262 360 196 Z" fill="#2A2330" stroke="#3B2A2A" stroke-width="5" stroke-linejoin="round"/><line x1="234" y1="436" x2="232" y2="474" stroke="#3B2A2A" stroke-width="34" stroke-linecap="round"/><line x1="234" y1="436" x2="232" y2="474" stroke="#FFE7D8" stroke-width="24" stroke-linecap="round"/><line x1="278" y1="436" x2="280" y2="474" stroke="#3B2A2A" stroke-width="34" stroke-linecap="round"/><line x1="278" y1="436" x2="280" y2="474" stroke="#FFE7D8" stroke-width="24" stroke-linecap="round"/><ellipse cx="226" cy="483" rx="23" ry="12" fill="#2B2228" stroke="#3B2A2A" stroke-width="5" transform="rotate(0 226 483)"/><ellipse cx="220" cy="479" rx="7" ry="3" fill="#5A4B55" transform="rotate(0 226 483)"/><ellipse cx="286" cy="483" rx="23" ry="12" fill="#2B2228" stroke="#3B2A2A" stroke-width="5" transform="rotate(0 286 483)"/><ellipse cx="280" cy="479" rx="7" ry="3" fill="#5A4B55" transform="rotate(0 286 483)"/><path d="M178 430 Q256 446 334 430 L336 448 Q256 464 176 448 Z" fill="#FFFBF4" stroke="#3B2A2A" stroke-width="5" stroke-linejoin="round"/><path d="M210 336 Q256 328 302 336 C322 348 334 392 340 438 Q256 452 172 438 C178 392 190 348 210 336 Z" fill="#D8312F" stroke="#3B2A2A" stroke-width="5" stroke-linejoin="round"/><path d="M215 366 L222 373 L229 366 M215 381 L222 388 L229 381 M215 396 L222 403 L229 396 M215 411 L222 418 L229 411 M215 426 L222 433 L229 426 " fill="none" stroke="#B01E24" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M283 366 L290 373 L297 366 M283 381 L290 388 L297 381 M283 396 L290 403 L297 396 M283 411 L290 418 L297 411 M283 426 L290 433 L297 426 " fill="none" stroke="#B01E24" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M180 424 Q256 438 332 424" fill="none" stroke="#B01E24" stroke-width="3.2"/><path d="M234 338 L256 376 L278 338 Z" fill="#FFFBF4" stroke="#3B2A2A" stroke-width="4" stroke-linejoin="round"/><path d="M256 352 L234 336 L230 358 Z" fill="#FFFBF4" stroke="#3B2A2A" stroke-width="3.5" stroke-linejoin="round"/><path d="M256 352 L278 336 L282 358 Z" fill="#FFFBF4" stroke="#3B2A2A" stroke-width="3.5" stroke-linejoin="round"/><circle cx="256" cy="366" r="4.5" fill="#F7C548" stroke="#3B2A2A" stroke-width="2"/></g>
          <g id="ip-head">
            <g transform="translate(200 256) scale(.909) translate(-256 -284)"><ellipse cx="256" cy="250" rx="108" ry="93" fill="#FFE7D8" stroke="#3B2A2A" stroke-width="5"/><ellipse cx="196" cy="310" rx="19" ry="10" fill="#FF8C9C" opacity=".55"/><ellipse cx="316" cy="310" rx="19" ry="10" fill="#FF8C9C" opacity=".55"/></g>
            <path id="ip-browL" d="M149 235 Q160 230 171 235" stroke="#3B2A2A" stroke-width="4" fill="none" stroke-linecap="round"/>
            <path id="ip-browR" d="M229 235 Q240 230 251 235" stroke="#3B2A2A" stroke-width="4" fill="none" stroke-linecap="round"/>
            <g id="ip-eyeL" transform="translate(160 256)">
              <g class="open"><ellipse rx="13.5" ry="16.5" fill="#2B1E26"/><circle cx="4.5" cy="-6.5" r="5.4" fill="#fff"/><circle cx="-4.5" cy="6.5" r="2.5" fill="#fff"/></g>
              <path class="shut" d="M-13 0 Q0 10 13 0" stroke="#3B2A2A" stroke-width="5.4" fill="none" stroke-linecap="round" opacity="0"/>
              <path class="joy" d="M-13.5 5 Q0 -13 13.5 5" stroke="#3B2A2A" stroke-width="5.4" fill="none" stroke-linecap="round" opacity="0"/>
            </g>
            <g id="ip-eyeR" transform="translate(240 256)">
              <g class="open"><ellipse rx="13.5" ry="16.5" fill="#2B1E26"/><circle cx="4.5" cy="-6.5" r="5.4" fill="#fff"/><circle cx="-4.5" cy="6.5" r="2.5" fill="#fff"/></g>
              <path class="shut" d="M-13 0 Q0 10 13 0" stroke="#3B2A2A" stroke-width="5.4" fill="none" stroke-linecap="round" opacity="0"/>
              <path class="joy" d="M-13.5 5 Q0 -13 13.5 5" stroke="#3B2A2A" stroke-width="5.4" fill="none" stroke-linecap="round" opacity="0"/>
            </g>
            <g id="ip-mouth" transform="translate(200 288)">
              <path class="smile" d="M-11 -2 Q0 9 11 -2" stroke="#3B2A2A" stroke-width="4.5" fill="none" stroke-linecap="round"/>
              <g class="talk" opacity="0"><path d="M-15 -6 Q0 -4 15 -6 Q13 15 0 17 Q-13 15 -15 -6 Z" fill="#A3283A" stroke="#3B2A2A" stroke-width="3.6" stroke-linejoin="round"/><path d="M-8 10 Q0 3 8 10 Q5 14.5 0 15 Q-5 14.5 -8 10 Z" fill="#FF8A97"/></g>
              <path class="grin" d="M-20 -5 Q0 -2 20 -5 Q17 20 0 22 Q-17 20 -20 -5 Z" fill="#A3283A" stroke="#3B2A2A" stroke-width="3.8" stroke-linejoin="round" opacity="0"/>
            </g>
            <g transform="translate(200 256) scale(.909) translate(-256 -284)"><path d="M158 200 C138 252 140 322 162 384 C172 392 186 390 192 380 C176 330 174 270 184 214 Z" fill="#2A2330" stroke="#3B2A2A" stroke-width="5" stroke-linejoin="round"/><path d="M354 200 C374 252 372 322 350 384 C340 392 326 390 320 380 C336 330 338 270 328 214 Z" fill="#2A2330" stroke="#3B2A2A" stroke-width="5" stroke-linejoin="round"/><path d="M166 260 C164 300 168 336 178 364" fill="none" stroke="#4B4258" stroke-width="3" stroke-linecap="round"/><path d="M346 260 C348 300 344 336 334 364" fill="none" stroke="#4B4258" stroke-width="3" stroke-linecap="round"/><path d="M156 196 C154 232 160 252 170 266 Q180 244 192 258 Q200 236 214 254 Q226 232 240 252 Q252 234 262 252 Q276 232 288 254 Q302 236 312 256 Q324 240 334 262 Q344 252 346 264 C356 248 360 228 356 196 Z" fill="#2A2330" stroke="#3B2A2A" stroke-width="5" stroke-linejoin="round"/><path d="M214 214 Q212 232 206 246 M262 214 Q264 232 260 246 M306 214 Q310 232 312 248" fill="none" stroke="#4B4258" stroke-width="3" stroke-linecap="round"/><g transform="rotate(-6 256 170)"><ellipse cx="256" cy="152" rx="126" ry="62" fill="#F4EBDC" stroke="#3B2A2A" stroke-width="5"/><path d="M256 92 Q206 120 178 192 M256 92 Q256 140 256 204 M256 92 Q306 120 334 192" fill="none" stroke="#E2D3BC" stroke-width="3.5" stroke-linecap="round"/><path d="M162 124 Q178 104 208 96" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".8"/><path d="M138 180 Q256 208 374 180 L372 194 Q256 222 140 194 Z" fill="#E2D3BC" stroke="#3B2A2A" stroke-width="5" stroke-linejoin="round"/><path d="M172 198 Q256 224 340 198 Q330 224 256 230 Q182 224 172 198 Z" fill="#CDBB9F" stroke="#3B2A2A" stroke-width="5" stroke-linejoin="round"/><circle cx="256" cy="91" r="8" fill="#F4EBDC" stroke="#3B2A2A" stroke-width="4"/></g><g transform="translate(340 238) rotate(14)"><path d="M0 -18 L4.4 -6.1 L17.1 -5.6 L7.1 2.3 L10.6 14.6 L0 7.5 L-10.6 14.6 L-7.1 2.3 L-17.1 -5.6 L-4.4 -6.1 Z" fill="#E6EAF1" stroke="#3B2A2A" stroke-width="3.5" stroke-linejoin="round"/><path d="M-3 -9 L-1 -2 L-8 -1" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/></g></g>
          </g>
          <g transform="translate(20 6)"><g id="ip-armL">
            <rect id="ip-finger" x="122.5" y="404" width="11" height="28" rx="5.5" fill="#FFE7D8" stroke="#3B2A2A" stroke-width="4.5" opacity="0"/>
            <circle cx="128" cy="402" r="14.5" fill="#FFE7D8" stroke="#3B2A2A" stroke-width="4.5"/>
            <path d="M128 326 L128 384" stroke="#3B2A2A" stroke-width="36" stroke-linecap="round"/><path d="M128 326 L128 384" stroke="#D8312F" stroke-width="27" stroke-linecap="round"/><path d="M128 380 L128 391" stroke="#B01E24" stroke-width="25"/>
          </g></g>
          <g id="ip-sign" opacity="0">
            <line x1="286" y1="256" x2="322" y2="108" stroke="#3B2A2A" stroke-width="11" stroke-linecap="round"/><line x1="286" y1="256" x2="322" y2="108" stroke="#C98F5A" stroke-width="5" stroke-linecap="round"/>
            <rect x="250" y="14" width="150" height="96" rx="14" fill="#fff" stroke="${C.main}" stroke-width="6"/>
            <text id="ip-signt" x="325" y="76" text-anchor="middle" font-size="38" font-weight="900" fill="${C.main}" font-family="NotoSC">第1章</text>
          </g>
          <g transform="translate(-20 6)"><g id="ip-armR">
            <circle cx="272" cy="402" r="14.5" fill="#FFE7D8" stroke="#3B2A2A" stroke-width="4.5"/>
            <path d="M272 326 L272 384" stroke="#3B2A2A" stroke-width="36" stroke-linecap="round"/><path d="M272 326 L272 384" stroke="#D8312F" stroke-width="27" stroke-linecap="round"/><path d="M272 380 L272 391" stroke="#B01E24" stroke-width="25"/>
          </g></g>
        </g>
        <text id="ip-q" x="44" y="96" font-size="76" font-weight="900" fill="${C.main}" font-family="NotoSC" opacity="0">?</text>
        <text id="ip-ex" x="40" y="100" font-size="84" font-weight="900" fill="${C.main}" font-family="NotoSC" opacity="0">!</text>
        <g id="ip-spk" opacity="0" fill="#F2B233">
          <path d="M60 120 l6 16 16 6 -16 6 -6 16 -6 -16 -16 -6 16 -6z"/>
          <path d="M350 170 l4 11 11 4 -11 4 -4 11 -4 -11 -11 -4 11 -4z"/>
          <path d="M330 40 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z"/>
        </g>
`;
