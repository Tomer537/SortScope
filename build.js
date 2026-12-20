const fs=require('node:fs');const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8');
let html=read('index.html').replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>');
for(const f of ['engine.js','app.js'])html=html.replace('<script src="'+f+'"></script>',()=>'<script>'+read(f)+'</script>');
process.stdout.write(html);
