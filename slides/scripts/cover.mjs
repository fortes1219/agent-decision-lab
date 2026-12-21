import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const dir = process.argv.includes('--pages') ? 'dist-pages' : 'dist'
const path = dir + '/index.html'
const html = readFileSync(path, 'utf8')
const font = readdirSync(dir + '/assets').find(
  (name) => name.startsWith('archivo-latin-900') && name.endsWith('.woff2'),
)
assert(font)
assert(!/href="https?:/.test(html), 'External asset in build')
const notices = [
  '@fontsource/archivo',
  '@slidev/client',
  '@slidev/theme-default',
  'three',
  'vue',
  'katex',
].map((name) => name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8'))
writeFileSync(dir + '/NOTICE.txt', [...notices, 'GSAP · https://gsap.com/standard-license/'].join('\n\n'))
// Keep the cover visible while Slidev mounts. Deep links skip the cover.
const first = `<style>
@font-face{font-family:Title;src:url(./assets/${font}) format('woff2');font-weight:900;font-display:swap}
body{margin:0;background:#0b111b}
#intro{position:fixed;inset:0;z-index:10000;display:grid;place-items:center;background:#0b111b;pointer-events:none}
#intro div{width:min(100vw,177.7778vh);aspect-ratio:16/9;position:relative;container-type:inline-size;background:radial-gradient(ellipse at 71% 29%,#35485c,#1a2938 23%,transparent 56%),linear-gradient(120deg,#080f18,#0b111b 58%,#040810);color:#f5f3ed}
#intro img{position:absolute;right:0;top:0;width:68.75%}
#intro article{position:absolute;left:5%;top:18%;font:900 8.2cqw/.92 Title,Arial,sans-serif;letter-spacing:-.054em}
#intro span{color:#ff8100}
#intro small{display:block;margin-top:2cqw;font:600 1.72cqw Arial;letter-spacing:.29em}
#intro p{font:600 1.8cqw/1.48 sans-serif;letter-spacing:.05em;color:#afc1d2;margin-top:2.75cqw}
</style>
<div id="intro"><div><img alt=""><article>AGENT<br>DECISION<br><span>LAB</span><small>FORTES HUANG</small><p>LoRA 微調後，小模型更知道<br>什麼時候該先問清楚嗎？</p></article></div></div>
<script>
{
 const el=document.querySelector('#intro')
 if(location.hash && !/^#\\/1(?:\\?|$)/.test(location.hash)) el.remove()
 else {
   const picture=el.querySelector('img')
   picture.src='./frame-1.webp'
   picture.decode().then(()=>performance.mark('cover-ready'))
   const observer=new MutationObserver(()=>{
     if(document.querySelector('.talk')){
       observer.disconnect()
       requestAnimationFrame(()=>el.remove())
     }
   })
   observer.observe(document.body,{childList:true,subtree:true})
 }
}
</script>`
writeFileSync(path, html.replace('<body>', '<body>' + first))
