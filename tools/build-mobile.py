"""Create a single-file Acode build from the app's local module graph."""
from pathlib import Path
import base64,json,re,sys
root=Path(__file__).resolve().parents[1]
def read(path):
    return (root/path).read_text(encoding='utf-8')
imports={}
def inline(name):
    def replace(m):
        path=m[1]
        spec='alef/'+path
        if spec not in imports:
            imports[spec]=None
            source=inline(path)
            imports[spec]='data:text/javascript;base64,'+base64.b64encode(source.encode()).decode()
        return "'"+spec+"'"
    return re.sub(r"""['"]\./([a-zA-Z0-9_.-]+\.js)['"]""",replace,read('js/'+name))
def script(src):
    assert '</script' not in src.lower()
    return '<script>'+src+'</script>'
html=read('integrada.html')
html=html.replace('<link rel="stylesheet" href="css/app.css">','<style>'+read('css/app.css')+'</style>')
html=re.sub(r'<aside class="music-shell".*?</aside>|<section class="music-controls music-dialog-controls".*?</section>|<audio id="studyMusicAudio".*?</audio>','',html,flags=re.S)
app=inline('app.study-candidate.js')
assert 'alef/publication-config.js' in imports and all(imports.values())
mapping='<script type="importmap">'+json.dumps({'imports':imports},separators=(',',':'))+'</script>'
html=html.split('<script src="js/lessons.js">')[0]+mapping+script(read('js/lessons.js'))+script('const visualCatalog={},dailyAudioCatalog={},wordAudioCatalog={};')+script(app)+'</body></html>\n'
assert not re.search(r'<script [^>]*src=|<link [^>]*stylesheet|PRIVATE KEY',html)
output=root/'movil/Hebreo-Alef.html'
if '--check' in sys.argv:
    if not output.exists() or output.read_bytes()!=html.encode():sys.exit('Run python3 tools/build-mobile.py')
else:
    output.parent.mkdir(exist_ok=True)
    output.write_bytes(html.encode())
print(len(imports),'modules,',len(html.encode()),'bytes')
