const fs=require('node:fs');const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8');
let html=read('index.html').replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>');
html=html.replace(/<script src="([a-z./]+\.js)"><\/script>/g,(_,f)=>'<script>'+read(f)+'</script>');
process.stdout.write(html);
