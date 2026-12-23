"""python3 examples/python.py drawings/cat.txt

Python spells group names (?P<name>) and stops counting \\1 references at 99,
so this renames the groups. The pattern is otherwise the same.
"""
import itertools, pathlib, re, sys

source = (pathlib.Path(__file__).parent.parent / 'regex.txt').read_text()
source = re.sub(r'\\(\d+)', r'(?P=g\1)', source)
number = itertools.count(1)
source = re.sub(r'(?<!\\)\((?!\?)', lambda _: f'(?P<g{next(number)}>', source)
source = re.sub(r'\(\?<(?=[a-z])', '(?P<', source)
regex = re.compile(source, re.S)

for path in sys.argv[1:]:
    match = regex.match(pathlib.Path(path).read_text().rstrip())
    names = [k for k, v in match.groupdict().items() if v is not None and not re.match(r'g\d', k)] if match else []
    print(path, *(names or ['no match']))
