import fs from 'node:fs'
const html=fs.readFileSync('dist/index.html','utf8')
const standalone=html.replace(/<script [^>]+src="([^"]+)"><\/script>/,(_,path)=>'<script type="module">'+fs.readFileSync('dist'+path,'utf8').replaceAll('</script>', '<\\/script>')+'</script>').replace(/<link [^>]+href="([^"]+)">/,(_,path)=>'<style>'+fs.readFileSync('dist'+path,'utf8')+'</style>')
fs.writeFileSync('ColorSimulator.html',standalone)
