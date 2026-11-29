# 公開する前に実行する。版番号（日時）を version.json・app.js・index.html にそろえて書き込む。
# 開いたままの iPad などは version.json の変化に気づいて、新しいファイルを読み込み直す。
import datetime, json, pathlib, re

here = pathlib.Path(__file__).parent
v = datetime.datetime.now().strftime('%Y%m%d-%H%M%S')
(here / 'version.json').write_text(json.dumps({'version': v}) + '\n', encoding='utf-8', newline='\n')
for name, pat, rep in [
    ('app.js', r"const APP_VERSION = '[^']*'", f"const APP_VERSION = '{v}'"),
    ('index.html', r'\?v=[^"]*"', f'?v={v}"'),
]:
    p = here / name
    s = p.read_text(encoding='utf-8')
    s, n = re.subn(pat, rep, s)
    assert n, name
    p.write_text(s, encoding='utf-8', newline='\n')
print(v)
