// Página do cliente: mapa interativo enviado pelo corretor/Central (sem login).
// Genérica: serve para qualquer empreendimento com mapa interativo (mapas_3d) e a função
// "mapa ao cliente" ligada. Para outro cliente com Supabase próprio, troque só SUPABASE_URL/CHAVE.
// O banco (mapa_cliente_abrir) entrega só o que o cliente pode ver: nada de simulação,
// reserva, formas de pagamento, nome de comprador ou observação interna.
(function () {
  "use strict";
  var SUPABASE_URL = "https://xigwlofqkmiibzbongkn.supabase.co";
  var CHAVE = "sb_publishable_mqppAm9n79xl6rYafzXyNQ_mGVoX3Vd";
  var ATUALIZAR_MS = 90 * 1000;

  function $(id) { return document.getElementById(id); }

  var codigo = "";
  var dados = null;
  var mapa = null;
  var lotesPorId = new Map();
  var loteAtual = null;
  var timerAtualizar = null;
  var timerRelogio = null;

  // ---------- utilidades ----------
  function rpc(nome, corpo) {
    return fetch(SUPABASE_URL + "/rest/v1/rpc/" + nome, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: CHAVE, Authorization: "Bearer " + CHAVE },
      body: JSON.stringify(corpo),
      cache: "no-store"
    }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
  }
  function soDigitos(s) { return String(s || "").replace(/\D/g, ""); }
  function linkWhats(telefone, texto) {
    var d = soDigitos(telefone);
    if (d.length < 10) return null;
    if (d.length <= 11) d = "55" + d;
    return "https://wa.me/" + d + "?text=" + encodeURIComponent(texto || "");
  }
  function dataHora(iso) {
    var d = new Date(iso);
    var dia = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    var hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    var hoje = new Date();
    var amanha = new Date(hoje.getTime() + 86400000);
    if (d.toDateString() === hoje.toDateString()) return "hoje às " + hora;
    if (d.toDateString() === amanha.toDateString()) return "amanhã às " + hora;
    return dia + " às " + hora;
  }
  function primeiroNome(nome) { return String(nome || "").trim().split(/\s+/)[0] || ""; }
  function numero(n, casas) {
    return Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: casas == null ? 2 : casas });
  }
  function fecharDialogo(d) { if (d && d.open) d.close(); }

  // ---------- telas de aviso ----------
  function mostrarTela(titulo, texto, whats) {
    if (timerAtualizar) clearInterval(timerAtualizar);
    if (timerRelogio) clearInterval(timerRelogio);
    document.querySelectorAll("dialog[open]").forEach(function (d) { d.close(); });
    $("mcApp").hidden = true;
    $("mcTela").hidden = false;
    $("mcTelaCarregando").hidden = true;
    $("mcCodigoForm").hidden = true;
    $("mcTelaAviso").hidden = false;
    $("mcTelaTitulo").textContent = titulo;
    $("mcTelaTexto").textContent = texto;
    var a = $("mcTelaWhats");
    if (whats) { a.href = whats; a.hidden = false; } else { a.hidden = true; }
  }
  function mostrarErro(r) {
    var corretor = (r && r.corretor) || {};
    var nomeCorretor = corretor.nome || "o corretor";
    var cliente = primeiroNome(r && r.cliente_nome);
    var pedir = linkWhats(corretor.telefone, "Olá, " + primeiroNome(corretor.nome) + "! " +
      (cliente ? "Aqui é " + cliente + ". " : "") + "O link do mapa interativo" +
      (r && r.empreendimento ? " do " + r.empreendimento : "") + " venceu. Pode me mandar um novo?");
    switch (r && r.erro) {
      case "VENCIDO":
        mostrarTela("Este link venceu",
          (cliente ? cliente + ", o" : "O") + " link do mapa valia até " + dataHora(r.expira_em) +
          ". Peça um novo para " + nomeCorretor + ".", pedir);
        break;
      case "CANCELADO":
        mostrarTela("Este link não vale mais",
          "Um link mais novo foi enviado ou este foi cancelado. Peça um novo para " + nomeCorretor + ".", pedir);
        break;
      case "DESLIGADO":
      case "SEM_MAPA":
        mostrarTela("Mapa indisponível", "O mapa interativo não está disponível no momento. Fale com " + nomeCorretor + ".", pedir);
        break;
      case "MUITAS_TENTATIVAS":
        mostrarTela("Aguarde um pouco", "Muitas tentativas em pouco tempo. Tente de novo daqui a alguns minutos.");
        break;
      default:
        mostrarTela("Link não encontrado", "Confira se o link está completo ou peça um novo ao corretor.");
    }
  }

  // ---------- abrir ----------
  // sem senha nem código para digitar (14/12/2026): o cliente só abre o link que recebeu
  function pedirCodigo() {
    mostrarTela("Link incompleto", "Abra o link completo que o corretor enviou pelo WhatsApp.");
  }
  $("mcCodigoForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var c = $("mcCodigoInput").value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (c.length !== 6) { $("mcCodigoInput").focus(); return; }
    var url = new URL(location.href);
    url.searchParams.set("c", c);
    history.replaceState(null, "", url.toString());
    iniciar(c);
  });

  function iniciar(c) {
    codigo = c;
    $("mcCodigoForm").hidden = true;
    $("mcTelaAviso").hidden = true;
    $("mcTelaCarregando").hidden = false;
    rpc("mapa_cliente_abrir", { p_codigo: codigo, p_contar: true })
      .then(function (r) {
        if (!r || !r.ok) { mostrarErro(r); return; }
        dados = r;
        montar();
      })
      .catch(function () {
        mostrarTela("Sem conexão", "Não foi possível abrir o mapa. Confira a internet e toque para tentar de novo.");
        $("mcTelaTexto").onclick = function () { iniciar(codigo); };
      });
  }

  function statusParaMapa(l) { return l.situacao === "disponivel" ? "disponivel" : "vendido"; }

  function montar() {
    lotesPorId = new Map();
    (dados.lotes || []).forEach(function (l) { lotesPorId.set(l.id, l); });
    $("mcTela").hidden = true;
    $("mcApp").hidden = false;
    document.title = "Mapa interativo · " + dados.empreendimento;
    $("mcEmpreendimento").textContent = dados.empreendimento;
    var corretor = dados.corretor || {};
    var whats = linkWhats(corretor.telefone, "Olá, " + primeiroNome(corretor.nome) + "! Aqui é " +
      primeiroNome(dados.cliente_nome) + ", estou vendo o mapa do " + dados.empreendimento + ".");
    var a = $("mcFalarCorretor");
    if (whats) { a.href = whats; a.hidden = false; } else { a.hidden = true; }
    atualizarFaixa();

    var statusPorId = new Map();
    lotesPorId.forEach(function (l, id) { statusPorId.set(id, statusParaMapa(l)); });
    var m = dados.mapa;
    var pontos = (m.pontos || []).filter(function (p) {
      return p.tipo === "informativo" || lotesPorId.has(p.lote_id);
    });
    mapa = window.SKLMapaImagem.init($("mcMapa"), {
      imagemUrl: m.imagem_url,
      larguraPx: m.largura_px,
      alturaPx: m.altura_px,
      pontos: pontos,
      statusPorId: statusPorId,
      onSelecionar: abrirLote,
      onAbrirInformativo: abrirFotos
    });
    setTimeout(function () { $("mcDica").classList.add("mc-dica-some"); }, 6000);

    timerAtualizar = setInterval(atualizar, ATUALIZAR_MS);
    timerRelogio = setInterval(atualizarFaixa, 30 * 1000);
  }

  function atualizarFaixa() {
    if (!dados) return;
    var faixa0 = $("mcBoasVindas");
    if (!dados.expira_em) {   // link sem prazo
      var nome0 = primeiroNome(dados.cliente_nome);
      faixa0.classList.remove("mc-faixa-alerta");
      faixa0.textContent = (nome0 ? "Olá, " + nome0 + "! " : "") + "Os lotes em verde estão disponíveis. Toque num lote para ver os detalhes.";
      return;
    }
    var falta = new Date(dados.expira_em).getTime() - Date.now();
    if (falta <= 0) { atualizar(); return; }
    var faixa = $("mcBoasVindas");
    var nome = primeiroNome(dados.cliente_nome);
    var texto = (nome ? "Olá, " + nome + "! " : "") + "Link pessoal, válido até " + dataHora(dados.expira_em) + ".";
    if (falta < 30 * 60 * 1000) {
      texto = (nome ? nome + ", o" : "O") + " link vence em " + Math.max(1, Math.round(falta / 60000)) + " min.";
      faixa.classList.add("mc-faixa-alerta");
    } else {
      faixa.classList.remove("mc-faixa-alerta");
    }
    faixa.textContent = texto;
  }

  // situação dos lotes muda enquanto o cliente olha (venda, reserva): atualiza sem contar acesso
  function atualizar() {
    if (!codigo) return;
    rpc("mapa_cliente_abrir", { p_codigo: codigo, p_contar: false }).then(function (r) {
      if (!r || !r.ok) { mostrarErro(r); return; }
      dados.expira_em = r.expira_em;
      (r.lotes || []).forEach(function (l) {
        var antes = lotesPorId.get(l.id);
        lotesPorId.set(l.id, l);
        if (!antes || antes.situacao !== l.situacao) mapa && mapa.atualizarStatus(l.id, statusParaMapa(l));
      });
      atualizarFaixa();
      if (loteAtual && $("mcLoteDialog").open) preencherLote(lotesPorId.get(loteAtual.id));
    }).catch(function () { /* sem internet agora: tenta na próxima */ });
  }
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible" && dados) atualizar();
  });

  // ---------- ficha do lote ----------
  function abrirLote(loteId) {
    var l = lotesPorId.get(loteId);
    if (!l) return;
    loteAtual = l;
    preencherLote(l);
    $("mcLoteDialog").showModal();
  }
  function preencherLote(l) {
    if (!l) return;
    var disp = l.situacao === "disponivel";
    $("mcLoteTitulo").textContent = "Quadra " + l.quadra + " · Lote " + l.lote;
    var selo = $("mcLoteSituacao");
    selo.textContent = disp ? "Disponível" : "Indisponível";
    selo.className = "mc-selo " + (disp ? "mc-selo-disp" : "mc-selo-indisp");
    $("mcLoteArea").textContent = l.area_m2 ? numero(l.area_m2) + " m²" : "—";
    $("mcLoteFrenteLinha").hidden = !l.testada_m;
    if (l.testada_m) $("mcLoteFrente").textContent = numero(l.testada_m) + " m";
    var mostrarValor = disp && dados.mostrar_valor;
    $("mcLoteValorLinha").hidden = !mostrarValor;
    if (mostrarValor) $("mcLoteValor").textContent = l.valor || "Consulte o corretor";
    $("mcLoteIndisp").hidden = disp;
    $("mcInteresseBotao").hidden = !disp;
    var corretor = dados.corretor || {};
    var w = linkWhats(corretor.telefone, "Olá, " + primeiroNome(corretor.nome) + "! Aqui é " +
      primeiroNome(dados.cliente_nome) + ". Vi no mapa a Quadra " + l.quadra + ", Lote " + l.lote + ".");
    var a = $("mcLoteWhats");
    if (w) { a.href = w; a.hidden = false; } else { a.hidden = true; }
  }

  // ---------- fotos ----------
  var fotos = [];
  var fotoIndice = 0;
  function abrirFotos(ponto) {
    fotos = (Array.isArray(ponto.imagens) && ponto.imagens.length) ? ponto.imagens : (ponto.imagem_url ? [ponto.imagem_url] : []);
    fotoIndice = 0;
    $("mcFotoTitulo").textContent = ponto.titulo || "Fotos";
    mostrarFoto();
    $("mcFotoDialog").showModal();
  }
  function mostrarFoto() {
    var img = $("mcFotoImagem");
    img.hidden = fotos.length === 0;
    if (fotos.length) img.src = fotos[fotoIndice];
    var varias = fotos.length > 1;
    $("mcFotoAnterior").hidden = !varias;
    $("mcFotoProxima").hidden = !varias;
    $("mcFotoContador").textContent = fotos.length ? (fotoIndice + 1) + " / " + fotos.length : "Sem fotos neste ponto.";
  }
  function passarFoto(delta) {
    if (fotos.length < 2) return;
    fotoIndice = (fotoIndice + delta + fotos.length) % fotos.length;
    mostrarFoto();
  }
  $("mcFotoAnterior").addEventListener("click", function () { passarFoto(-1); });
  $("mcFotoProxima").addEventListener("click", function () { passarFoto(1); });
  document.addEventListener("keydown", function (e) {
    if (!$("mcFotoDialog").open) return;
    if (e.key === "ArrowLeft") passarFoto(-1);
    if (e.key === "ArrowRight") passarFoto(1);
  });
  (function () {
    var area = document.querySelector(".mc-foto-area");
    var x0 = null;
    area.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    area.addEventListener("touchend", function (e) {
      if (x0 == null) return;
      var dx = e.changedTouches[0].clientX - x0;
      x0 = null;
      if (Math.abs(dx) > 40) passarFoto(dx < 0 ? 1 : -1);
    });
  })();

  // ---------- pré-cadastro ----------
  function mascaraTelefone(v) {
    var d = soDigitos(v).slice(0, 11);
    if (d.length <= 2) return d.length ? "(" + d : "";
    if (d.length <= 6) return "(" + d.slice(0, 2) + ") " + d.slice(2);
    if (d.length <= 10) return "(" + d.slice(0, 2) + ") " + d.slice(2, 6) + "-" + d.slice(6);
    return "(" + d.slice(0, 2) + ") " + d.slice(2, 7) + "-" + d.slice(7);
  }
  $("mcIntTelefone").addEventListener("input", function (e) { e.target.value = mascaraTelefone(e.target.value); });

  $("mcInteresseBotao").addEventListener("click", function () {
    if (!loteAtual) return;
    $("mcInteresseForm").hidden = false;
    $("mcInteresseOk").hidden = true;
    $("mcIntErro").hidden = true;
    $("mcInteresseLote").textContent = "Quadra " + loteAtual.quadra + " · Lote " + loteAtual.lote +
      (dados.mostrar_valor && loteAtual.valor ? " · " + loteAtual.valor : "");
    if (!$("mcIntNome").value) $("mcIntNome").value = dados.cliente_nome || "";
    if (!$("mcIntTelefone").value && dados.cliente_telefone) $("mcIntTelefone").value = mascaraTelefone(dados.cliente_telefone);
    trocarDialogo($("mcLoteDialog"), $("mcInteresseDialog"));
  });

  var ERROS = {
    NOME: "Informe seu nome.",
    TELEFONE: "Informe um celular com DDD.",
    EMAIL: "Confira o e-mail.",
    LIMITE: "Você já enviou vários pedidos por este link. O corretor vai falar com você.",
    VENCIDO: "O link venceu. Peça um novo ao corretor.",
    CANCELADO: "Este link não vale mais. Peça um novo ao corretor.",
    DESLIGADO: "O mapa não está disponível no momento.",
    LOTE: "Lote não encontrado."
  };
  $("mcInteresseForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var erro = $("mcIntErro");
    var nome = $("mcIntNome").value.trim();
    var tel = $("mcIntTelefone").value.trim();
    if (nome.length < 2) { erro.textContent = ERROS.NOME; erro.hidden = false; return; }
    if (soDigitos(tel).length < 10) { erro.textContent = ERROS.TELEFONE; erro.hidden = false; return; }
    erro.hidden = true;
    var botao = $("mcIntEnviar");
    botao.disabled = true;
    botao.textContent = "Enviando…";
    rpc("mapa_cliente_registrar_interesse", {
      p_codigo: codigo,
      p_lote_id: loteAtual ? loteAtual.id : null,
      p_dados: {
        nome: nome,
        telefone: tel,
        email: $("mcIntEmail").value.trim(),
        cidade: $("mcIntCidade").value.trim(),
        forma_pagamento: $("mcIntPagamento").value,
        mensagem: $("mcIntMensagem").value.trim()
      }
    }).then(function (r) {
      if (!r || !r.ok) {
        erro.textContent = ERROS[r && r.erro] || "Não foi possível enviar. Tente de novo.";
        erro.hidden = false;
        return;
      }
      $("mcInteresseForm").hidden = true;
      $("mcInteresseOk").hidden = false;
      $("mcIntMensagem").value = "";
      var corretor = dados.corretor || {};
      $("mcInteresseOkTexto").textContent = (r.corretor || "O corretor") + " e a equipe de vendas já receberam seus dados e vão falar com você.";
      var w = linkWhats(corretor.telefone, "Olá, " + primeiroNome(corretor.nome) + "! Aqui é " + primeiroNome(nome) +
        ". Acabei de mandar meu interesse na Quadra " + loteAtual.quadra + ", Lote " + loteAtual.lote + " pelo mapa.");
      var a = $("mcInteresseOkWhats");
      if (w) { a.href = w; a.hidden = false; } else { a.hidden = true; }
    }).catch(function () {
      erro.textContent = "Sem conexão. Confira a internet e tente de novo.";
      erro.hidden = false;
    }).then(function () {
      botao.disabled = false;
      botao.textContent = "Enviar";
    });
  });

  // ---------- diálogos: fechar pelo ×, por fora e pelo Voltar do celular ----------
  // Cada diálogo aberto ganha uma entrada no histórico (o Voltar do celular fecha o diálogo
  // em vez de sair da página). Trocar de um diálogo para outro reaproveita a mesma entrada.
  var ignorarVolta = 0;
  document.querySelectorAll("dialog").forEach(function (d) {
    d.addEventListener("click", function (e) {
      if (e.target === d || (e.target.closest && e.target.closest("[data-fechar]"))) d.close();
    });
    d.addEventListener("close", function () {
      if (d._mcHist) { d._mcHist = false; ignorarVolta++; history.back(); }
    });
    var abrir = d.showModal.bind(d);
    d.showModal = function () {
      abrir();
      d._mcHist = true;
      history.pushState({ mcDialogo: true }, "");
    };
  });
  function trocarDialogo(de, para) {
    de._mcHist = false;
    de.close();
    HTMLDialogElement.prototype.showModal.call(para);
    para._mcHist = true;
  }
  window.addEventListener("popstate", function () {
    if (ignorarVolta > 0) { ignorarVolta--; return; }
    document.querySelectorAll("dialog[open]").forEach(function (d) { d._mcHist = false; d.close(); });
  });

  // ---------- começo ----------
  var c = (new URLSearchParams(location.search).get("c") || location.hash.replace(/^#/, "") || "")
    .toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (c.length === 6) iniciar(c); else pedirCodigo();
})();
