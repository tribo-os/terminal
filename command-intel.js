/**
 * Tribo Terminal — Inteligência de Comandos, Ortografia, Histórico e Correções Aprendidas.
 */
(function (global) {
  const HISTORY_KEY = 'tribo.terminal.history.v1';
  const FIXES_KEY = 'tribo.terminal.fixes.v1';

  /** Catálogo inicial de comandos conhecidos (FreeBSD, Unix, Git, Podman, Rede, Dev). */
  const KNOWN_COMMANDS = [
    // FreeBSD / Sistema
    { cmd: 'pkg install', cat: 'FreeBSD', desc: 'Instala pacotes binários no FreeBSD' },
    { cmd: 'pkg search', cat: 'FreeBSD', desc: 'Procura pacotes disponíveis no repositório pkg' },
    { cmd: 'pkg upgrade', cat: 'FreeBSD', desc: 'Atualiza todos os pacotes instalados' },
    { cmd: 'pkg info', cat: 'FreeBSD', desc: 'Lista pacotes instalados no sistema' },
    { cmd: 'pkg delete', cat: 'FreeBSD', desc: 'Remove um pacote instalado' },
    { cmd: 'service -e', cat: 'FreeBSD', desc: 'Lista serviços habilitados no rc.conf' },
    { cmd: 'service <nome> status', cat: 'FreeBSD', desc: 'Verifica o estado de um serviço' },
    { cmd: 'service <nome> restart', cat: 'FreeBSD', desc: 'Reinicia um serviço do sistema' },
    { cmd: 'sysrc', cat: 'FreeBSD', desc: 'Consulta ou altera variáveis em /etc/rc.conf' },
    { cmd: 'freebsd-version -kru', cat: 'FreeBSD', desc: 'Mostra versões do kernel e userland FreeBSD' },
    { cmd: 'dmesg | tail -n 40', cat: 'FreeBSD', desc: 'Exibe as últimas mensagens do kernel' },
    { cmd: 'kldstat', cat: 'FreeBSD', desc: 'Lista módulos de kernel carregados' },
    { cmd: 'kldload', cat: 'FreeBSD', desc: 'Carrega um módulo de kernel' },
    { cmd: 'gpart show', cat: 'Disco', desc: 'Mostra tabelas de partição dos discos' },
    { cmd: 'zfs list', cat: 'ZFS', desc: 'Lista datasets ZFS e pontos de montagem' },
    { cmd: 'zpool status', cat: 'ZFS', desc: 'Mostra saúde e status dos pools ZFS' },
    { cmd: 'zfs create', cat: 'ZFS', desc: 'Cria um novo dataset ZFS' },
    { cmd: 'df -hT', cat: 'Disco', desc: 'Mostra uso de disco e tipo de filesystem' },
    { cmd: 'du -sh *', cat: 'Disco', desc: 'Mostra tamanho de cada pasta/arquivo atual' },
    { cmd: 'pw usershow', cat: 'Usuários', desc: 'Mostra detalhes e grupos de um usuário' },
    { cmd: 'pw groupmod <grupo> -m <user>', cat: 'Usuários', desc: 'Adiciona usuário a um grupo' },

    // Arquivos & Navegação
    { cmd: 'ls -lah', cat: 'Arquivos', desc: 'Lista arquivos com detalhes, ocultos e tamanhos legíveis' },
    { cmd: 'cd', cat: 'Arquivos', desc: 'Muda o diretório atual' },
    { cmd: 'pwd', cat: 'Arquivos', desc: 'Exibe o caminho completo do diretório atual' },
    { cmd: 'mkdir -p', cat: 'Arquivos', desc: 'Cria diretórios recursivamente' },
    { cmd: 'cp -a', cat: 'Arquivos', desc: 'Copia arquivos/pastas preservando permissões' },
    { cmd: 'mv', cat: 'Arquivos', desc: 'Move ou renomeia arquivos e diretórios' },
    { cmd: 'rm -rf', cat: 'Arquivos', desc: 'Remove arquivos/diretórios recursivamente (cuidado)' },
    { cmd: 'find . -name', cat: 'Arquivos', desc: 'Busca arquivos por nome a partir da pasta atual' },
    { cmd: 'grep -rn', cat: 'Texto', desc: 'Busca texto recursivamente em arquivos com número de linha' },
    { cmd: 'tail -f', cat: 'Texto', desc: 'Acompanha em tempo real o final de um arquivo de log' },
    { cmd: 'head -n 30', cat: 'Texto', desc: 'Exibe as primeiras 30 linhas de um arquivo' },
    { cmd: 'cat', cat: 'Texto', desc: 'Exibe o conteúdo de um arquivo' },
    { cmd: 'chmod +x', cat: 'Permissões', desc: 'Torna um arquivo executável' },
    { cmd: 'chown -R', cat: 'Permissões', desc: 'Altera proprietário e grupo recursivamente' },
    { cmd: 'tar -czf', cat: 'Compactação', desc: 'Compacta arquivos em .tar.gz' },
    { cmd: 'tar -xzf', cat: 'Compactação', desc: 'Extrai arquivo .tar.gz' },

    // Processos & Rede
    { cmd: 'ps aux', cat: 'Processos', desc: 'Lista todos os processos em execução' },
    { cmd: 'top', cat: 'Processos', desc: 'Monitor interativo de CPU e memória' },
    { cmd: 'kill -9', cat: 'Processos', desc: 'Encerra imediatamente um processo pelo PID' },
    { cmd: 'sockstat -4l', cat: 'Rede', desc: 'Lista portas TCP/UDP abertas no FreeBSD' },
    { cmd: 'ifconfig', cat: 'Rede', desc: 'Mostra e configura interfaces de rede' },
    { cmd: 'ping -c 4', cat: 'Rede', desc: 'Testa conectividade com 4 pacotes ICMP' },
    { cmd: 'curl -I', cat: 'Rede', desc: 'Consulta apenas os cabeçalhos HTTP de uma URL' },
    { cmd: 'fetch', cat: 'Rede', desc: 'Baixa arquivos via HTTP/HTTPS (nativo FreeBSD)' },
    { cmd: 'ssh', cat: 'Rede', desc: 'Conecta a um servidor remoto via SSH' },

    // Git
    { cmd: 'git status', cat: 'Git', desc: 'Mostra arquivos modificados e estado do branch' },
    { cmd: 'git diff', cat: 'Git', desc: 'Exibe diferenças não commitadas' },
    { cmd: 'git log --oneline -n 15', cat: 'Git', desc: 'Mostra histórico resumido dos últimos 15 commits' },
    { cmd: 'git add -A', cat: 'Git', desc: 'Adiciona todas as alterações para o próximo commit' },
    { cmd: 'git commit -m ""', cat: 'Git', desc: 'Cria um commit com mensagem' },
    { cmd: 'git push', cat: 'Git', desc: 'Envia commits locais para o repositório remoto' },
    { cmd: 'git pull', cat: 'Git', desc: 'Baixa e integra alterações do repositório remoto' },
    { cmd: 'git checkout -b', cat: 'Git', desc: 'Cria e muda para uma nova branch' },
    { cmd: 'git branch -a', cat: 'Git', desc: 'Lista branches locais e remotas' },

    // Podman / Containers
    { cmd: 'sudo podman ps -a', cat: 'Containers', desc: 'Lista todos os containers Podman' },
    { cmd: 'sudo podman images', cat: 'Containers', desc: 'Lista imagens baixadas no Podman' },
    { cmd: 'sudo podman logs -f', cat: 'Containers', desc: 'Acompanha logs de um container' },
    { cmd: 'sudo podman pull', cat: 'Containers', desc: 'Baixa uma imagem de container' },
    { cmd: 'sudo podman run -it --rm', cat: 'Containers', desc: 'Executa um container interativo temporário' },

    // Dev / Utilitários
    { cmd: 'python3', cat: 'Dev', desc: 'Inicia interpretador ou script Python 3' },
    { cmd: 'node', cat: 'Dev', desc: 'Executa JavaScript com Node.js' },
    { cmd: 'tmux list-sessions', cat: 'Sessões', desc: 'Lista sessões tmux ativas' },
    { cmd: 'clear', cat: 'Terminal', desc: 'Limpa a tela do terminal' },
    { cmd: 'man', cat: 'Ajuda', desc: 'Abre o manual do comando no FreeBSD' }
  ];

  /** Traduções / correções diretas comuns (Linux -> FreeBSD ou typos clássicos). */
  const DIRECT_CORRECTIONS = {
    'apt': { fix: 'pkg', reason: 'No FreeBSD o gerenciador de pacotes é pkg' },
    'apt-get': { fix: 'pkg', reason: 'No FreeBSD o gerenciador de pacotes é pkg' },
    'systemctl': { fix: 'service', reason: 'No FreeBSD use service <nome> start|stop|status' },
    'ss': { fix: 'sockstat -4l', reason: 'No FreeBSD use sockstat para listar portas' },
    'ip': { fix: 'ifconfig', reason: 'No FreeBSD use ifconfig para interfaces de rede' },
    'gti': { fix: 'git', reason: 'Erro de digitação em git' },
    'gi': { fix: 'git', reason: 'Erro de digitação em git' },
    'sl': { fix: 'ls -lah', reason: 'Erro de digitação em ls' },
    'ls-la': { fix: 'ls -lah', reason: 'Faltou espaço entre ls e -la' },
    'cd..': { fix: 'cd ..', reason: 'Faltou espaço entre cd e ..' },
    'pyhton': { fix: 'python3', reason: 'Erro de digitação em python3' },
    'pyhton3': { fix: 'python3', reason: 'Erro de digitação em python3' },
    'pyton': { fix: 'python3', reason: 'Erro de digitação em python3' },
    'mkdri': { fix: 'mkdir -p', reason: 'Erro de digitação em mkdir' },
    'gerp': { fix: 'grep -rn', reason: 'Erro de digitação em grep' },
    'clera': { fix: 'clear', reason: 'Erro de digitação em clear' },
    'celar': { fix: 'clear', reason: 'Erro de digitação em clear' },
    'podmn': { fix: 'sudo podman', reason: 'Erro de digitação em podman' },
    'dockre': { fix: 'sudo podman', reason: 'Erro de digitação (Tribo OS usa podman)' },
    'suod': { fix: 'sudo', reason: 'Erro de digitação em sudo' },
    'sduo': { fix: 'sudo', reason: 'Erro de digitação em sudo' }
  };

  /** Base inicial de correções de erros conhecidos (usuário pode adicionar/editar/exportar). */
  const DEFAULT_ERROR_FIXES = [
    {
      id: 'err-perm-denied',
      pattern: 'permission denied',
      fix: 'sudo !!',
      note: 'Executar o último comando com privilégios de administrador (sudo)',
      builtin: true
    },
    {
      id: 'err-zfs-podman',
      pattern: 'zfs dataset',
      fix: 'sudo zfs create -p -o mountpoint=/var/db/containers/storage $(df /var/db/containers | awk \'NR==2{print $1}\' | cut -d/ -f1)/containers',
      note: 'Cria o dataset ZFS obrigatório para o storage do Podman no FreeBSD',
      builtin: true
    },
    {
      id: 'err-not-git',
      pattern: 'not a git repository',
      fix: 'git init',
      note: 'Inicializa um repositório Git na pasta atual',
      builtin: true
    },
    {
      id: 'err-addr-in-use',
      pattern: 'address already in use',
      fix: 'sockstat -4l',
      note: 'Lista qual processo está ocupando a porta no FreeBSD',
      builtin: true
    },
    {
      id: 'err-pkg-lock',
      pattern: 'database is locked',
      fix: 'sudo pkg update -f',
      note: 'Força atualização do índice do pkg após encerrar outro processo pkg',
      builtin: true
    },
    {
      id: 'err-rootless-podman',
      pattern: 'rootless mode is not supported',
      fix: 'sudo podman ps -a',
      note: 'No FreeBSD o Podman requer execução como root (sudo)',
      builtin: true
    }
  ];

  function levenshtein(a, b) {
    const m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    const dp = Array.from({ length: m + 1 }, (_, i) => i);
    for (let j = 1; j <= n; j++) {
      let prev = dp[0];
      dp[0] = j;
      for (let i = 1; i <= m; i++) {
        const tmp = dp[i];
        dp[i] = Math.min(dp[i] + 1, dp[i - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = tmp;
      }
    }
    return dp[m];
  }

  class CommandIntel {
    constructor() {
      this.history = this._load(HISTORY_KEY, []);
      this.fixes = this._loadFixes();
    }

    _load(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch {
        return fallback;
      }
    }

    _save(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
    }

    _loadFixes() {
      const saved = this._load(FIXES_KEY, null);
      if (Array.isArray(saved) && saved.length) return saved;
      this._save(FIXES_KEY, DEFAULT_ERROR_FIXES);
      return [...DEFAULT_ERROR_FIXES];
    }

    recordCommand(cmd) {
      const clean = String(cmd || '').trim();
      if (!clean) return;
      const now = new Date().toISOString();
      const idx = this.history.findIndex(item => item.cmd === clean);
      if (idx >= 0) {
        const existing = this.history.splice(idx, 1)[0];
        existing.count = (existing.count || 1) + 1;
        existing.lastAt = now;
        this.history.unshift(existing);
      } else {
        this.history.unshift({ cmd: clean, count: 1, lastAt: now });
      }
      if (this.history.length > 500) this.history.length = 500;
      this._save(HISTORY_KEY, this.history);
    }

    clearHistory() {
      this.history = [];
      this._save(HISTORY_KEY, this.history);
    }

    getHistory(query = '') {
      const q = String(query || '').trim().toLowerCase();
      if (!q) return this.history;
      return this.history.filter(item => item.cmd.toLowerCase().includes(q));
    }

    /** Verifica erro ortográfico / typo no comando sendo digitado. */
    checkSpelling(input) {
      const text = String(input || '').trim();
      if (!text) return null;
      const parts = text.split(/\s+/);
      const first = parts[0].toLowerCase();
      const rest = parts.slice(1).join(' ');

      if (DIRECT_CORRECTIONS[first]) {
        const hit = DIRECT_CORRECTIONS[first];
        const suggested = rest ? `${hit.fix} ${rest}` : hit.fix;
        return { original: text, suggested, reason: hit.reason };
      }

      // Checa typo de subcomando git / pkg (ex: "git stauts", "pkg isntall")
      if ((first === 'git' || first === 'pkg') && parts[1]) {
        const sub = parts[1].toLowerCase();
        const validSubs = first === 'git'
          ? ['status', 'diff', 'log', 'add', 'commit', 'push', 'pull', 'checkout', 'branch', 'merge', 'stash', 'clone', 'init', 'reset', 'rebase']
          : ['install', 'search', 'upgrade', 'update', 'info', 'delete', 'remove', 'autoremove', 'clean', 'audit', 'which'];
        if (!validSubs.includes(sub) && sub.length >= 3) {
          let best = null, bestDist = 3;
          for (const cand of validSubs) {
            const d = levenshtein(sub, cand);
            if (d > 0 && d < bestDist) { bestDist = d; best = cand; }
          }
          if (best) {
            const tail = parts.slice(2).join(' ');
            const suggested = `${first} ${best}${tail ? ' ' + tail : ''}`;
            return { original: text, suggested, reason: `Subcomando "${sub}" corrigido para "${best}"` };
          }
        }
      }

      // Distância de Levenshtein para o primeiro token contra comandos conhecidos
      const baseTokens = [...new Set(KNOWN_COMMANDS.map(c => c.cmd.split(/\s+/)[0].toLowerCase()))];
      if (!baseTokens.includes(first) && first.length >= 3) {
        let best = null, bestDist = 3;
        for (const cand of baseTokens) {
          if (Math.abs(cand.length - first.length) > 2) continue;
          const d = levenshtein(first, cand);
          if (d > 0 && d < bestDist) { bestDist = d; best = cand; }
        }
        if (best) {
          const suggested = rest ? `${best} ${rest}` : best;
          return { original: text, suggested, reason: `Possível erro de digitação em "${first}"` };
        }
      }

      return null;
    }

    /** Retorna sugestões de comandos para a tabela em tempo real (histórico + catálogo). */
    suggest(input = '', limit = 30) {
      const q = String(input || '').trim().toLowerCase();
      const out = [];
      const seen = new Set();

      // 1. Histórico do usuário com match
      for (const item of this.history) {
        const low = item.cmd.toLowerCase();
        if (!q || low.includes(q)) {
          const score = low.startsWith(q) ? 100 : 60;
          if (!seen.has(item.cmd)) {
            seen.add(item.cmd);
            out.push({
              cmd: item.cmd,
              cat: 'Histórico',
              desc: `Usado ${item.count}x`,
              score: score + Math.min(item.count || 1, 20)
            });
          }
        }
      }

      // 2. Catálogo conhecido
      for (const item of KNOWN_COMMANDS) {
        const low = item.cmd.toLowerCase();
        const descLow = item.desc.toLowerCase();
        const catLow = item.cat.toLowerCase();
        if (!q || low.includes(q) || descLow.includes(q) || catLow.includes(q)) {
          if (!seen.has(item.cmd)) {
            seen.add(item.cmd);
            const score = !q ? 40 : (low.startsWith(q) ? 90 : (low.includes(q) ? 55 : 30));
            out.push({ cmd: item.cmd, cat: item.cat, desc: item.desc, score });
          }
        }
      }

      out.sort((a, b) => b.score - a.score);
      return out.slice(0, limit);
    }

    /** Analisa saída de erro do terminal e busca correções registradas. */
    detectErrorAndFix(outputChunk, lastCommand = '') {
      const clean = String(outputChunk || '').replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '').replace(/\r/g, '');
      const lines = clean.split('\n').map(l => l.trim()).filter(Boolean);
      const errLine = lines.find(l =>
        /not found|permission denied|no such file|error:|fatal:|failed|cannot|invalid|denied|command not found|does not exist|already in use|not supported/i.test(l)
      );
      if (!errLine) return null;

      const lowErr = errLine.toLowerCase();
      const matched = this.fixes.filter(f => {
        const pat = String(f.pattern || '').trim().toLowerCase();
        return pat && lowErr.includes(pat);
      });

      // Resolve "!!" com o último comando executado
      const resolved = matched.map(f => ({
        ...f,
        resolvedFix: f.fix.includes('!!') && lastCommand
          ? f.fix.replace(/!!/g, lastCommand)
          : f.fix
      }));

      // Se foi "command not found", tenta correção ortográfica automática do último comando
      if (!resolved.length && /not found/i.test(lowErr) && lastCommand) {
        const spell = this.checkSpelling(lastCommand);
        if (spell) {
          resolved.push({
            id: 'auto-spell',
            pattern: 'not found',
            fix: spell.suggested,
            resolvedFix: spell.suggested,
            note: spell.reason,
            builtin: true
          });
        }
      }

      return { errorLine: errLine, lastCommand, matches: resolved };
    }

    addFix({ pattern, fix, note = '' }) {
      const p = String(pattern || '').trim();
      const f = String(fix || '').trim();
      if (!p || !f) throw new Error('Informe o padrão do erro e o comando corretivo.');
      const entry = {
        id: 'fix-' + Date.now().toString(36),
        pattern: p,
        fix: f,
        note: String(note || '').trim() || 'Correção registrada pelo usuário',
        builtin: false
      };
      this.fixes.unshift(entry);
      this._save(FIXES_KEY, this.fixes);
      return entry;
    }

    removeFix(id) {
      this.fixes = this.fixes.filter(f => f.id !== id);
      this._save(FIXES_KEY, this.fixes);
    }

    exportFixesJson() {
      return JSON.stringify(this.fixes, null, 2);
    }
  }

  global.TerminalCommandIntel = new CommandIntel();
})(window);
