// =============================================
//  EstudeX | duvidas.js
//  API: Java Spring Boot
//  Base: http://localhost:8080
// =============================================

const API_BASE_URL = 'http://localhost:8080';

// =============================================
//  SEÇÃO 1 – BUSCAR DÚVIDAS (GET)
//  Rota: GET /duvidas
//  Filtra no front pelo idUtilizador logado
// =============================================

async function carregarDuvidas() {
    const idUtilizador = localStorage.getItem('idUtilizador');

    if (!idUtilizador) {
        console.warn('Utilizador não autenticado.');
        // window.location.href = '/login.html';
        return;
    }

    const listContainer = document.querySelector('.doubt-list');

    listContainer.innerHTML = `
        <div class="loading-state">
            <i class="fas fa-spinner fa-spin"></i>
            <span>Carregando suas dúvidas...</span>
        </div>`;

    try {
        // GET /duvidas → retorna todas; filtramos pelo idUtilizador no front
        const response = await fetch(`${API_BASE_URL}/duvidas`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error(`Erro HTTP ${response.status}: ${response.statusText}`);
        }

        const todasDuvidas = await response.json();

        // Filtra apenas as dúvidas do utilizador logado
        // Suporta tanto { idUtilizador: 1 } quanto { utilizador: { idUtilizador: 1 } }
        const minhasDuvidas = todasDuvidas.filter(d => {
            const id = d.idUtilizador ?? d.utilizador?.idUtilizador;
            return String(id) === String(idUtilizador);
        });

        renderizarDuvidas(minhasDuvidas, listContainer);

    } catch (error) {
        console.error('Falha ao buscar dúvidas:', error);
        listContainer.innerHTML = `
            <div class="error-state">
                <i class="fas fa-exclamation-triangle"></i>
                <span>Não foi possível carregar as dúvidas. Tente novamente.</span>
                <button onclick="carregarDuvidas()" class="btn-primary" style="margin-top:10px">
                    <i class="fas fa-redo"></i> Tentar novamente
                </button>
            </div>`;
    }
}

// =============================================
//  SEÇÃO 2 – RENDERIZAR DÚVIDAS NO DOM
// =============================================

/**
 * Campos esperados do entity Duvida (Spring Boot serializa em camelCase):
 * { idDuvida, titulo, descricao, statusDuvida, momento, idConteudo, idUtilizador }
 */
function renderizarDuvidas(duvidas, container) {
    container.innerHTML = '';

    if (!duvidas || duvidas.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-inbox" style="font-size:2rem; color: var(--primary-color)"></i>
                <p>Você ainda não enviou nenhuma dúvida.</p>
            </div>`;
        return;
    }

    duvidas.forEach(duvida => {
        // Suporta camelCase (Spring padrão) e PascalCase (SQL Server direto)
        const titulo    = duvida.titulo       ?? duvida.Titulo       ?? '—';
        const status    = duvida.statusDuvida ?? duvida.StatusDuvida ?? 'Em Análise';
        const momento   = duvida.momento      ?? duvida.Momento;
        const id        = duvida.idDuvida;

        const statusClass   = mapearClasseStatus(status);
        const btnDisabled   = status !== 'Respondida' ? 'disabled' : '';
        const dataFormatada = formatarData(momento);

        const card = document.createElement('div');
        card.classList.add('doubt-item', statusClass);
        card.dataset.idDuvida = id;

        card.innerHTML = `
            <div class="doubt-info">
                <i class="fas fa-question-circle doubt-icon"></i>
                <div class="doubt-texts">
                    <span class="doubt-title-text">${escapeHtml(titulo)}</span>
                    <span class="doubt-date">${dataFormatada}</span>
                </div>
            </div>
            <div class="doubt-actions">
                <span class="doubt-status">${escapeHtml(status)}</span>
                <button class="btn-view-answer ${btnDisabled}"
                        onclick="verResposta(${id})"
                        ${btnDisabled}>
                    Ver Resposta
                </button>
            </div>`;

        container.appendChild(card);
    });
}

// =============================================
//  SEÇÃO 3 – VER RESPOSTA  GET /duvidas/{id}
//  Usa o endpoint buscarPorId já existente
// =============================================

async function verResposta(idDuvida) {
    try {
        const response = await fetch(`${API_BASE_URL}/duvidas/${idDuvida}`, {
            method: 'GET',
            headers: { 'Content-Type': 'application/json' }
        });

        if (!response.ok) throw new Error(`Erro ${response.status}`);

        const duvida = await response.json();

        // Substitua pelo modal do seu projeto se tiver
        alert(
            `📌 ${duvida.titulo ?? duvida.Titulo}\n\n` +
            `❓ ${duvida.descricao ?? duvida.Descricao}\n\n` +
            `✅ Status: ${duvida.statusDuvida ?? duvida.StatusDuvida}`
        );

    } catch (error) {
        console.error('Erro ao buscar resposta:', error);
        alert('Não foi possível carregar a resposta. Tente novamente.');
    }
}

// =============================================
//  SEÇÃO 4 – ENVIAR NOVA DÚVIDA  POST /duvidas
// =============================================

async function enviarDuvida(event) {
    event.preventDefault();

    const titulo       = document.getElementById('doubt-title').value.trim();
    const descricao    = document.getElementById('doubt-content').value.trim();
    const idUtilizador = parseInt(localStorage.getItem('idUtilizador'));
    const idConteudo   = parseInt(localStorage.getItem('idConteudo') ?? '1');

    if (!titulo || !descricao) return;

    const btnSubmit = document.querySelector('.btn-primary');
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Enviando...';

    // Payload compatível com @RequestBody Duvida do Spring
    // Se o entity usar objetos aninhados (ex: @ManyToOne), troque para:
    //   utilizador: { idUtilizador },  conteudo: { idConteudo }
    const payload = {
        titulo,
        descricao,
        statusDuvida : 'Em Análise',
        momento      : new Date().toISOString(),
        idUtilizador,
        idConteudo
    };

    try {
        const response = await fetch(`${API_BASE_URL}/duvidas`, {
            method : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body   : JSON.stringify(payload)
        });

        if (!response.ok) throw new Error(`Erro ${response.status}`);

        document.getElementById('doubt-title').value   = '';
        document.getElementById('doubt-content').value = '';

        await carregarDuvidas(); // Atualiza a lista após envio

    } catch (error) {
        console.error('Erro ao enviar dúvida:', error);
        alert('Falha ao enviar. Verifique sua conexão e tente novamente.');
    } finally {
        btnSubmit.disabled = false;
        btnSubmit.innerHTML = 'Enviar Dúvida <i class="fas fa-arrow-right"></i>';
    }
}

// =============================================
//  SEÇÃO 5 – UTILITÁRIOS
// =============================================

function mapearClasseStatus(status) {
    const mapa = {
        'Respondida' : 'answered',
        'Em Análise' : 'pending',
        'Pendente'   : 'pending',
        'Cancelada'  : 'cancelled'
    };
    return mapa[status] ?? 'pending';
}

function formatarData(isoString) {
    if (!isoString) return '';
    return new Date(isoString).toLocaleDateString('pt-BR', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
    });
}

function escapeHtml(str = '') {
    return str
        .replace(/&/g,  '&amp;')
        .replace(/</g,  '&lt;')
        .replace(/>/g,  '&gt;')
        .replace(/"/g,  '&quot;')
        .replace(/'/g,  '&#039;');
}

// =============================================
//  SEÇÃO 6 – INICIALIZAÇÃO
// =============================================

document.addEventListener('DOMContentLoaded', () => {

    // Sidebar toggle
    const sidebar    = document.querySelector('.sidebar');
    const menuToggle = document.getElementById('menu-toggle');
    const dataCards  = document.querySelectorAll('.data-card');

    if (menuToggle && sidebar) {
        menuToggle.addEventListener('click', () => {
            window.innerWidth <= 768
                ? sidebar.classList.toggle('active')
                : sidebar.classList.toggle('collapsed');
        });
    }

    // Hover nos cards
    dataCards.forEach(card => {
        card.addEventListener('mouseenter', () => {
            card.style.boxShadow = '0 0 20px var(--primary-color)';
        });
        card.addEventListener('mouseleave', () => {
            card.style.boxShadow = '0 4px 15px var(--shadow-color)';
        });
    });

    // Scanline effect
    document.body.style.setProperty('--scanline-opacity', '0.05');
    const style = document.createElement('style');
    style.innerHTML = `
        body::before {
            content: '';
            position: fixed;
            top: 0; left: 0;
            width: 100%; height: 100%;
            background: repeating-linear-gradient(
                0deg,
                rgba(0,0,0,var(--scanline-opacity)),
                rgba(0,0,0,var(--scanline-opacity)) 1px,
                transparent 1px,
                transparent 2px
            );
            pointer-events: none;
            z-index: -1;
            opacity: 0.5;
        }`;
    document.head.appendChild(style);

    // Glitch no título
    const pageTitle = document.querySelector('.page-title');
    if (pageTitle) {
        pageTitle.classList.add('glitch-text');
        setTimeout(() => pageTitle.classList.remove('glitch-text'), 5000);
    }

    // Submit do formulário
    const form = document.querySelector('.doubt-form');
    if (form) form.addEventListener('submit', enviarDuvida);

    // Dispara o GET ao carregar a página
    carregarDuvidas();
});