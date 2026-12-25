// 蓝色课件：默认样式，结构和动效就是 gen.mjs 里的默认值
export default {
  id: 'blue', name: '蓝色课件', tag: '清爽、讲课通用',
  colors: { main: '#2B5FD9', main2: '#4C7DF0', deep: '#1A3A8A', ink: '#1E2230', paper: '#F3F5F9' },
  ip: 'catboy', sfx: 'clear', music: '内置',
  stage: ({ C }) => ({ css: `#bg:before{content:'';position:absolute;inset:0;background:repeating-linear-gradient(135deg,rgba(0,0,0,.025) 0 2px,transparent 2px 30px);}
    #panel{box-shadow:0 16px 40px rgba(0,0,0,.14),0 0 0 5px #fff,0 0 0 7px ${C.main}40}` }),
  css: { pops: () => '#root .tr.fs{height:930px}' }, // 铺满时换章，底下留出字幕
};
