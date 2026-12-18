/**
 * Tribo Terminal — Painel Lateral Inteligente:
 *  - Sugestões em tabela + correção ortográfica de comandos em tempo real
 *  - Detecção de erros + base persistente de correções aprendidas
 *  - Aba de Histórico persistente e pesquisável
 *  - Chat LLM integrado ao Ollama
 */
class TerminalAssistant {
  constructor(container, { getContext, onSelect, onRun }) {
    this.container = container;
    this.getContext = getContext;
    this.onSelect = onSelect;
    this.onRun = onRun || onSelect;
    this.intel = window.TerminalCommandIntel;
    this.currentInput = '';
    this.lastError = null;
    this.activeTab = 'suggest';

    const t = key => (window.TerminalI18n ? TerminalI18n.t(key) : key);
    this.t = t;

    container.innerHTML = `
      <div class="assistant-heading">
        <div class="assistant-title-row">
          <strong>Assistente do Terminal</strong>
          <button type="button" class="paje-tab-tool assistant-wide-btn" id="assistant-wide" title="Alternar largura da tabela (normal / ampla)" aria-label="Alternar largura">↔</button>
        </div>
        <nav class="paje-tab-group assistant-tabs" aria-label="Abas do assistente">
          <button type="button" class="paje-tab-tool" data-tab="suggest" aria-selected="true">Sugestões</button>
          <button type="button" class="paje-tab-tool" data-tab="history" aria-selected="false">Histórico</button>
          <button type="button" class="paje-tab-tool" data-tab="chat" aria-selected="false">Conversa</button>
          <button type="button" class="paje-tab-tool" data-tab="config" aria-selected="false">Conexão</button>
        </nav>
      </div>

      <!-- ABA 1: SUGESTÕES, ORTOGRAFIA E CORREÇÃO DE ERROS -->
      <div class="assistant-pane" data-pane="suggest">
        <div id="intel-spell-box" class="intel-alert intel-spell" hidden></div>
        <div id="intel-error-box" class="intel-alert intel-error" hidden></div>

        <form id="intel-fix-form" class="intel-fix-form" hidden>
          <div class="intel-fix-title">Registrar correção permanente</div>
          <label><span>Texto do erro (padrão)</span><input class="paje-input" name="pattern" required placeholder="Ex.: permission denied"></label>
          <label><span>Comando corretivo (use !! para repetir o comando)</span><input class="paje-input" name="fix" required placeholder="Ex.: sudo !!"></label>
          <label><span>Explicação</span><input class="paje-input" name="note" placeholder="Por que isso corrige o erro"></label>
          <div class="intel-fix-actions">
            <button type="submit" class="paje-btn paje-btn-primary paje-btn-sm">Salvar correção</button>
            <button type="button" class="paje-btn paje-btn-secondary paje-btn-sm" id="intel-fix-cancel">Cancelar</button>
          </div>
        </form>

        <div class="intel-toolbar">
          <input type="search" id="intel-suggest-filter" class="paje-input" placeholder="Filtrar comandos ou digite no terminal…" autocomplete="off" />
          <button type="button" class="paje-btn paje-btn-secondary paje-btn-sm" id="intel-new-fix-btn" title="Cadastrar nova regra de correção de erro">+ Regra</button>
        </div>

        <div class="intel-table-wrap">
          <table class="intel-table">
            <thead>
              <tr><th>Comando</th><th>Tipo</th><th>Descrição</th><th></th></tr>
            </thead>
            <tbody id="intel-suggest-body"></tbody>
          </table>
        </div>

        <details class="intel-fixes-drawer">
          <summary>Correções registradas (<span id="intel-fixes-count">0</span>)</summary>
          <div class="intel-fixes-bar">
            <button type="button" class="paje-btn paje-btn-secondary paje-btn-sm" id="intel-export-fixes">Copiar JSON das correções</button>
          </div>
          <div id="intel-fixes-list" class="intel-fixes-list"></div>
        </details>
      </div>

      <!-- ABA 2: HISTÓRICO -->
      <div class="assistant-pane" data-pane="history" hidden>
        <div class="intel-toolbar">
          <input type="search" id="intel-history-filter" class="paje-input" placeholder="Buscar no histórico…" autocomplete="off" />
          <button type="button" class="paje-btn paje-btn-secondary paje-btn-sm" id="intel-history-clear" title="Limpar histórico salvo">Limpar</button>
        </div>
        <div class="intel-table-wrap">
          <table class="intel-table">
            <thead>
              <tr><th>Comando</th><th>Usos</th><th>Hora</th><th></th></tr>
            </thead>
            <tbody id="intel-history-body"></tbody>
          </table>
        </div>
      </div>

      <!-- ABA 3: CONVERSA (LLM / OLLAMA) -->
      <div class="assistant-pane assistant-chat" data-pane="chat" hidden>
        <div class="assistant-transcript" role="log" aria-live="polite"></div>
        <form class="assistant-compose">
          <label><input type="checkbox" name="context" checked> <span>Incluir contexto da sessão</span></label>
          <textarea class="paje-input" aria-label="Mensagem" placeholder="Pergunte sobre um erro ou comando…" required></textarea>
          <button class="paje-btn paje-btn-primary" type="submit">Enviar</button>
        </form>
      </div>

      <!-- ABA 4: CONEXÃO -->
      <form class="assistant-pane assistant-config" data-pane="config" hidden>
        <label><span>Provedor</span>
          <select class="paje-input" name="provider">
            <option value="Ollama">Ollama</option>
            <option value="Personalizado">Personalizado</option>
          </select>
        </label>
        <label><span>URL da API</span><input class="paje-input" type="url" name="url" placeholder="http://127.0.0.1:11434" required></label>
        <label><span>Modelo</span><input class="paje-input" type="text" name="model" placeholder="qwen2.5-coder:7b ou llama3.2"></label>
        <button class="paje-btn paje-btn-primary" type="submit">Salvar conexão</button>
        <p class="paje-text-muted" role="status"></p>
      </form>
    `;

    this._bindEvents();
    this.renderSuggestions();
    this.renderFixesList();
    this.renderHistory();
  }

  _esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  switchTab(tab) {
    this.activeTab = tab;
    for (const btn of this.container.querySelectorAll('[data-tab]')) {
      btn.setAttribute('aria-selected', String(btn.dataset.tab === tab));
    }
    for (const pane of this.container.querySelectorAll('[data-pane]')) {
      pane.hidden = pane.dataset.pane !== tab;
    }
    if (tab === 'history') this.renderHistory();
    if (tab === 'suggest') this.renderSuggestions();
  }

  _bindEvents() {
    const q = sel => this.container.querySelector(sel);

    for (const btn of this.container.querySelectorAll('[data-tab]')) {
      btn.onclick = () => this.switchTab(btn.dataset.tab);
    }

    q('#assistant-wide').onclick = () => {
      this.container.classList.toggle('is-wide');
      window.dispatchEvent(new Event('resize'));
    };

    q('#intel-suggest-filter').oninput = () => this.renderSuggestions();
    q('#intel-history-filter').oninput = () => this.renderHistory();
    q('#intel-history-clear').onclick = () => {
      this.intel?.clearHistory();
      this.renderHistory();
    };

    q('#intel-new-fix-btn').onclick = () => {
      const form = q('#intel-fix-form');
      form.hidden = !form.hidden;
      if (!form.hidden) form.elements.pattern.focus();
    };
    q('#intel-fix-cancel').onclick = () => { q('#intel-fix-form').hidden = true; };

    q('#intel-fix-form').onsubmit = ev => {
      ev.preventDefault();
      const form = ev.currentTarget;
      try {
        this.intel?.addFix({
          pattern: form.elements.pattern.value,
          fix: form.elements.fix.value,
          note: form.elements.note.value
        });
        form.reset();
        form.hidden = true;
        this.renderFixesList();
        if (this.lastError) {
          const refreshed = this.intel?.detectErrorAndFix(this.lastError.errorLine, this.lastError.lastCommand);
          if (refreshed) this.showError(refreshed);
        }
      } catch (err) {
        alert(err.message);
      }
    };

    q('#intel-export-fixes').onclick = () => {
      const json = this.intel?.exportFixesJson() || '[]';
      navigator.clipboard?.writeText(json).then(() => {
        q('#intel-export-fixes').textContent = 'JSON copiado!';
        setTimeout(() => { q('#intel-export-fixes').textContent = 'Copiar JSON das correções'; }, 1800);
      }).catch(() => {});
    };

    // Delegação para tabela de sugestões e histórico
    this.container.addEventListener('click', ev => {
      const insertBtn = ev.target.closest('[data-insert-cmd]');
      if (insertBtn) {
        this.onSelect(insertBtn.dataset.insertCmd);
        return;
      }
      const runBtn = ev.target.closest('[data-run-cmd]');
      if (runBtn) {
        this.onRun(runBtn.dataset.runCmd);
        return;
      }
      const openFixBtn = ev.target.closest('[data-learn-error]');
      if (openFixBtn) {
        const form = q('#intel-fix-form');
        form.hidden = false;
        form.elements.pattern.value = openFixBtn.dataset.learnError || '';
        form.elements.fix.value = this.lastError?.lastCommand ? `sudo ${this.lastError.lastCommand}` : '';
        form.elements.fix.focus();
        return;
      }
      const delFixBtn = ev.target.closest('[data-del-fix]');
      if (delFixBtn) {
        this.intel?.removeFix(delFixBtn.dataset.delFix);
        this.renderFixesList();
      }
    });

    // Config & Chat Ollama
    this.log = q('.assistant-transcript');
    this.message('assistant', 'Olá! Posso ajudar com comandos FreeBSD, erros ou scripts da sessão.');

    const config = q('.assistant-config');
    const saved = JSON.parse(localStorage.getItem('paje.terminal.assistant') || '{}');
    config.elements.provider.value = saved.provider || 'Ollama';
    config.elements.url.value = saved.url || 'http://127.0.0.1:11434';
    config.elements.model.value = saved.model || 'qwen2.5-coder:7b';

    config.onsubmit = event => {
      event.preventDefault();
      try {
        const url = new URL(config.elements.url.value);
        if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Use HTTP ou HTTPS.');
        localStorage.setItem('paje.terminal.assistant', JSON.stringify({
          provider: config.elements.provider.value,
          url: url.origin,
          model: config.elements.model.value.trim() || 'qwen2.5-coder:7b'
        }));
        config.querySelector('[role=status]').textContent = 'Conexão salva.';
      } catch (err) {
        config.querySelector('[role=status]').textContent = err.message;
      }
    };

    q('.assistant-compose').onsubmit = async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const input = form.querySelector('textarea');
      const prompt = input.value.trim();
      if (!prompt) return;
      const context = form.elements.context.checked ? this.getContext().slice(-3000) : '';
      this.message('user', prompt);
      input.value = '';

      const cfg = JSON.parse(localStorage.getItem('paje.terminal.assistant') || '{}');
      const baseUrl = (cfg.url || 'http://127.0.0.1:11434').replace(/\/+$/, '');
      const model = cfg.model || 'qwen2.5-coder:7b';
      const pendingMsg = this.message('assistant', `Consultando ${cfg.provider || 'Ollama'} (${model})…`);

      try {
        const res = await fetch(`${baseUrl}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model,
            stream: false,
            messages: [
              { role: 'system', content: 'Você é o assistente do Terminal do Tribo OS (FreeBSD). Responda em português de forma direta e forneça comandos prontos em blocos de código.' },
              ...(context ? [{ role: 'user', content: `Contexto recente do terminal:\n${context}` }] : []),
              { role: 'user', content: prompt }
            ]
          })
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const reply = data?.message?.content || data?.response || 'Sem resposta.';
        pendingMsg.textContent = reply;
        const cmds = [...reply.matchAll(/```(?:sh|bash|zsh|shell)?\n([^`]+)```/g)].map(m => m[1].trim()).filter(Boolean);
        for (const cmd of cmds.slice(0, 3)) {
          const single = cmd.split('\n')[0].trim();
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'paje-btn paje-btn-secondary paje-btn-sm';
          b.textContent = 'Inserir · ' + single;
          b.onclick = () => this.onSelect(single);
          pendingMsg.append(document.createElement('br'), b);
        }
      } catch {
        pendingMsg.textContent = `Não foi possível conectar em ${baseUrl}. Configure o Ollama na aba Conexão ou use a aba Sugestões (offline).`;
      }
      this.log.scrollTop = this.log.scrollHeight;
    };
  }

  /** Atualizado em tempo real conforme o usuário digita no Monaco Editor do terminal. */
  updateLiveInput(text) {
    this.currentInput = String(text || '');
    const spellBox = this.container.querySelector('#intel-spell-box');
    const spell = this.intel?.checkSpelling(this.currentInput);
    if (spellBox) {
      if (spell) {
        spellBox.hidden = false;
        spellBox.innerHTML = `
          <div class="intel-alert-head"><strong>Correção ortográfica</strong> · ${this._esc(spell.reason)}</div>
          <div class="intel-alert-cmd"><code>${this._esc(spell.suggested)}</code></div>
          <div class="intel-alert-actions">
            <button type="button" class="paje-btn paje-btn-primary paje-btn-sm" data-insert-cmd="${this._esc(spell.suggested)}">Corrigir</button>
            <button type="button" class="paje-btn paje-btn-secondary paje-btn-sm" data-run-cmd="${this._esc(spell.suggested)}">Executar</button>
          </div>
        `;
      } else {
        spellBox.hidden = true;
      }
    }
    if (this.activeTab === 'suggest') {
      this.renderSuggestions();
    }
  }

  /** Chamado quando um comando é executado no terminal. */
  onCommandExecuted(cmd) {
    this.intel?.recordCommand(cmd);
    if (this.activeTab === 'history') this.renderHistory();
    if (this.activeTab === 'suggest') this.renderSuggestions();
  }

  /** Chamado quando um erro é detectado na saída do terminal. */
  showError(info) {
    this.lastError = info;
    const box = this.container.querySelector('#intel-error-box');
    if (!box) return;
    if (!info) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    const shortErr = info.errorLine.slice(0, 120);
    const fixesHtml = info.matches.length
      ? info.matches.map(m => `
          <div class="intel-match-row">
            <div>
              <code>${this._esc(m.resolvedFix)}</code>
              <small>${this._esc(m.note)}</small>
            </div>
            <div class="intel-row-btns">
              <button type="button" class="paje-btn paje-btn-primary paje-btn-sm" data-insert-cmd="${this._esc(m.resolvedFix)}">Inserir</button>
              <button type="button" class="paje-btn paje-btn-secondary paje-btn-sm" data-run-cmd="${this._esc(m.resolvedFix)}">▶</button>
            </div>
          </div>
        `).join('')
      : `<div class="intel-no-fix">Nenhuma correção registrada ainda para este erro.</div>`;

    box.innerHTML = `
      <div class="intel-alert-head"><strong>Erro detectado</strong></div>
      <div class="intel-err-line">${this._esc(shortErr)}</div>
      ${fixesHtml}
      <div class="intel-alert-actions">
        <button type="button" class="paje-btn paje-btn-secondary paje-btn-sm" data-learn-error="${this._esc(shortErr.slice(0, 60))}">+ Registrar correção para este erro</button>
      </div>
    `;
  }

  renderSuggestions() {
    const tbody = this.container.querySelector('#intel-suggest-body');
    if (!tbody || !this.intel) return;
    const manual = this.container.querySelector('#intel-suggest-filter')?.value || '';
    const query = manual.trim() || this.currentInput.trim();
    const items = this.intel.suggest(query, 40);
    if (!items.length) {
      tbody.innerHTML = `<tr><td colspan="4" class="intel-empty">Nenhum comando encontrado para "${this._esc(query)}".</td></tr>`;
      return;
    }
    tbody.innerHTML = items.map(item => `
      <tr>
        <td class="intel-cmd-cell"><code>${this._esc(item.cmd)}</code></td>
        <td><span class="intel-cat-badge">${this._esc(item.cat)}</span></td>
        <td class="intel-desc-cell">${this._esc(item.desc)}</td>
        <td class="intel-act-cell">
          <button type="button" class="paje-btn paje-btn-secondary paje-btn-sm" data-insert-cmd="${this._esc(item.cmd)}" title="Inserir no prompt">↙</button>
          <button type="button" class="paje-btn paje-btn-secondary paje-btn-sm" data-run-cmd="${this._esc(item.cmd)}" title="Executar agora">▶</button>
        </td>
      </tr>
    `).join('');
  }

  renderHistory() {
    const tbody = this.container.querySelector('#intel-history-body');
    if (!tbody || !this.intel) return;
    const q = this.container.querySelector('#intel-history-filter')?.value || '';
    const items = this.intel.getHistory(q);
    if (!items.length) {
      tbody.innerHTML = `<tr><td colspan="4" class="intel-empty">Nenhum comando no histórico ainda.</td></tr>`;
      return;
    }
    tbody.innerHTML = items.slice(0, 150).map(item => {
      const dt = item.lastAt ? new Date(item.lastAt) : null;
      const hm = dt && !Number.isNaN(dt.getTime())
        ? `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`
        : '—';
      return `
        <tr>
          <td class="intel-cmd-cell"><code>${this._esc(item.cmd)}</code></td>
          <td class="intel-num-cell">${item.count || 1}×</td>
          <td class="intel-num-cell">${hm}</td>
          <td class="intel-act-cell">
            <button type="button" class="paje-btn paje-btn-secondary paje-btn-sm" data-insert-cmd="${this._esc(item.cmd)}" title="Inserir no prompt">↙</button>
            <button type="button" class="paje-btn paje-btn-secondary paje-btn-sm" data-run-cmd="${this._esc(item.cmd)}" title="Executar agora">▶</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  renderFixesList() {
    const list = this.container.querySelector('#intel-fixes-list');
    const count = this.container.querySelector('#intel-fixes-count');
    if (!list || !this.intel) return;
    const fixes = this.intel.fixes || [];
    if (count) count.textContent = String(fixes.length);
    list.innerHTML = fixes.map(f => `
      <div class="intel-fix-item">
        <div>
          <div class="intel-fix-pat">Erro: <code>${this._esc(f.pattern)}</code></div>
          <div class="intel-fix-cmd">→ <code>${this._esc(f.fix)}</code></div>
          <small>${this._esc(f.note)}</small>
        </div>
        <button type="button" class="paje-btn paje-btn-secondary paje-btn-sm" data-del-fix="${this._esc(f.id)}" title="Remover regra">×</button>
      </div>
    `).join('');
  }

  message(role, text) {
    const block = document.createElement('div');
    block.className = 'assistant-message';
    block.dataset.role = role;
    block.textContent = text;
    this.log.append(block);
    this.log.scrollTop = this.log.scrollHeight;
    return block;
  }
}
