// 成片样式。每套一个文件，默认导出一个对象，能写的字段：
//   id name tag        编号、名字、一句话说明
//   colors             { main 主色, main2 亮一点, deep 深一点, ink 文字, paper 底色 }，用户可以再改，所以 CSS 里一律用 x.C.xxx
//   ip                 选了自己的小人时默认显不显示：'catboy' 显示 | 'none' 不显示
//   sfx music          默认音效套装、配乐
//   fonts              [[CSS 里的名字, engine/fonts 下的文件名, 字重范围]]
//   geo(g)             改版式：返回 { PX, PY, PW, PH, CAPY } 里要改的（画面框位置大小、字幕基准线）；画面框必须保持 g.aspect 比例
//   size(x)            改文字的 [最大宽度, 最大字号, 最小字号]，键见 gen.mjs 的 SZ
//   stage(x)           { css, under, over }：底图 #bg、画框 #panel、盖在画面上面的装饰 #over
//   css                { captions, side, pops, ip, intro, outro }：每个 (x) => CSS，接在默认 CSS 后面
//   html               同上几个键：每个 (x) => HTML，放在该层最底下当装饰
//   motion             { cap, ch, card, trans, pop, bub, hook, title, outro }：替换默认动效（函数会原样写进页面，不能引用外面的变量）
//   cardDur            字卡最多停留几秒（不写就一直停到下一张）
// 默认的结构、类名、动效都在 gen.mjs 里。类名和 id 不能改：预览、导出、剪映草稿都靠它们找文字。
export const IDS = ['blue', 'tech', 'mag', 'note', 'full', 'keynote', 'variety', 'code', 'board'];
/** 没写样式的老工程、样式名不对，都用蓝色课件 */
export const loadSkin = async (id) => (await import(`./${IDS.includes(id) ? id : 'blue'}.mjs`)).default;
export const allSkins = () => Promise.all(IDS.map(loadSkin));
