"""Put the regex, fonts, examples and code into one page: python3 src/build.py"""
import base64, pathlib
here = pathlib.Path(__file__).parent; root = here.parent
read = lambda p: p.read_text()
font = lambda n: base64.b64encode((here / n).read_bytes()).decode()
page = read(here / 'page.html')
for key, value in {'DISPLAY': font('londrina-solid.woff2'), 'MONO': font('dm-mono.woff2'), 'HOW': read(here / 'how.html'),
                   'REGEX': read(root / 'regex.txt'), 'EXAMPLES': read(here / 'examples.json'), 'APP': read(here / 'app.js')}.items():
    page = page.replace(f'@@{key}@@', value)
(root / 'index.html').write_text(page)
print('index.html', len(page) // 1024, 'KB')
