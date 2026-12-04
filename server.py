"""Servidor local do site do Nelson Neto Team (só biblioteca padrão do Python).

    python server.py 5550

- Gera o site (tools/montar.py) ao ligar e serve a pasta publico/ com os códigos de erro certos (400, 403, 404, 500, 503).
- Arquivo MANUTENCAO na pasta do projeto: todas as páginas respondem 503 (o painel continua abrindo).
- Para testar as páginas de erro: /erro/500, /erro/503 etc.
- O painel (/admin/) salva direto aqui: GET/POST /api/dados e POST /api/foto. Só aceita pedidos do próprio computador.
"""
import http.server, json, os, re, sys, base64, pathlib, urllib.parse, time, subprocess

RAIZ = pathlib.Path(__file__).resolve().parent
PUB = RAIZ / 'publico'
DADOS = RAIZ / 'dados' / 'site.json'
UPLOADS = RAIZ / 'assets' / 'img' / 'uploads'
LIMITE = 8 * 1024 * 1024
LOCAL = ('127.0.0.1', '::1')


def montar():
    r = subprocess.run([sys.executable, str(RAIZ / 'tools' / 'montar.py')], capture_output=True, text=True, encoding='utf-8')
    print(r.stdout.strip() or r.stderr.strip())
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip().splitlines()[-1] if r.stderr.strip() else 'Falha ao gerar o site')


class Site(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(PUB), **k)

    def log_message(self, fmt, *args):
        sys.stdout.write('%s %s\n' % (time.strftime('%H:%M:%S'), fmt % args))

    def end_headers(self):
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'strict-origin-when-cross-origin')
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def erro(self, cod):
        arq = PUB / f'{cod}.html'
        corpo = arq.read_bytes() if arq.exists() else f'Erro {cod}'.encode()
        self.send_response(cod)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(corpo)))
        if cod == 503:
            self.send_header('Retry-After', '600')
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(corpo)

    def json(self, obj, cod=200):
        corpo = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(cod)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        try:
            if len(self.path) > 2000 or '\x00' in self.path:
                return self.erro(400)
            p = urllib.parse.unquote(urllib.parse.urlsplit(self.path).path)
            if '..' in p:
                return self.erro(400)
            if p == '/api/estado':
                return self.json({'local': self.client_address[0] in LOCAL, 'manutencao': (RAIZ / 'MANUTENCAO').exists()})
            if p == '/api/dados':
                if self.client_address[0] not in LOCAL:
                    return self.erro(403)
                return self.json(json.loads(DADOS.read_text(encoding='utf-8')))
            if any(x.startswith('.') for x in p.split('/') if x):
                return self.erro(403)
            if (RAIZ / 'MANUTENCAO').exists() and not p.startswith(('/admin', '/assets', '/api')) and not re.match(r'^/\d{3}\.html$', p):
                return self.erro(503)
            m = re.match(r'^/erro/(\d{3})$', p)
            if m and (PUB / f'{m.group(1)}.html').exists():
                return self.erro(int(m.group(1)))
            alvo = PUB / p.lstrip('/')
            if alvo.is_dir():
                if not (alvo / 'index.html').exists():
                    return self.erro(403)
                if not p.endswith('/'):
                    self.send_response(301); self.send_header('Location', p + '/'); self.end_headers(); return
            elif not alvo.exists():
                return self.erro(404)
            return super().do_GET()
        except Exception as e:  # noqa
            print('ERRO 500:', e)
            return self.erro(500)

    def do_POST(self):
        if self.client_address[0] not in LOCAL:
            return self.erro(403)
        origem = self.headers.get('Origin', '')
        if origem and not re.match(r'^https?://(127\.0\.0\.1|localhost)(:\d+)?$', origem):
            return self.erro(403)
        tam = int(self.headers.get('Content-Length') or 0)
        if tam <= 0 or tam > LIMITE:
            return self.json({'ok': False, 'erro': 'Tamanho inválido'}, 400)
        try:
            dados = json.loads(self.rfile.read(tam).decode('utf-8'))
        except Exception:
            return self.json({'ok': False, 'erro': 'JSON inválido'}, 400)
        p = urllib.parse.urlsplit(self.path).path
        try:
            if p == '/api/dados':
                if not isinstance(dados, dict) or 'contato' not in dados or 'planos' not in dados:
                    return self.json({'ok': False, 'erro': 'Conteúdo incompleto'}, 400)
                copias = RAIZ / 'tools' / 'copias'
                copias.mkdir(parents=True, exist_ok=True)
                anterior = DADOS.read_text(encoding='utf-8')
                (copias / time.strftime('site-%Y%m%d-%H%M%S.json')).write_text(anterior, encoding='utf-8')
                DADOS.write_text(json.dumps(dados, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
                try:
                    montar()
                except Exception as e:
                    DADOS.write_text(anterior, encoding='utf-8'); montar()
                    return self.json({'ok': False, 'erro': 'Não deu para gerar o site com esse conteúdo: ' + str(e)}, 400)
                return self.json({'ok': True})
            if p == '/api/foto':
                nome = re.sub(r'[^a-z0-9.-]+', '-', str(dados.get('nome', 'foto')).lower()).strip('-') or 'foto'
                m = re.match(r'^data:image/(webp|jpeg|png);base64,(.+)$', str(dados.get('dados', '')))
                if not m:
                    return self.json({'ok': False, 'erro': 'Imagem inválida'}, 400)
                ext = {'jpeg': 'jpg'}.get(m.group(1), m.group(1))
                nome = re.sub(r'\.(jpe?g|png|webp)$', '', nome)[:60] + '-' + time.strftime('%H%M%S') + '.' + ext
                UPLOADS.mkdir(parents=True, exist_ok=True)
                bruto = base64.b64decode(m.group(2))
                (UPLOADS / nome).write_bytes(bruto)
                (PUB / 'assets' / 'img' / 'uploads').mkdir(parents=True, exist_ok=True)
                (PUB / 'assets' / 'img' / 'uploads' / nome).write_bytes(bruto)
                return self.json({'ok': True, 'caminho': 'assets/img/uploads/' + nome})
        except Exception as e:
            print('ERRO no painel:', e)
            return self.json({'ok': False, 'erro': str(e)}, 500)
        return self.erro(404)


if __name__ == '__main__':
    porta = int(sys.argv[1]) if len(sys.argv) > 1 else 5550
    os.chdir(RAIZ)
    montar()
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', porta), Site)
    print(f'Nelson Neto Team em http://127.0.0.1:{porta}/  (painel: /admin/)')
    srv.serve_forever()
