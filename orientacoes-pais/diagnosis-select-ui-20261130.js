/*
 * Orientações aos Pais — lista de seleção do diagnóstico (30/11/2026)
 *
 * O campo "Diagnóstico ou síndrome clínica" deixou de ser digitado: é um <select id="diagnosis">,
 * preenchido aqui com os diagnósticos que têm ficha própria (orientações específicas), em ordem
 * alfabética e agrupados pela letra inicial.
 *
 * Critério, lido do próprio catálogo (sem lista fixa: ficha nova entra sozinha):
 *   fica fora  catalogOnly === true                          -> só a nota de cadastro
 *   fica fora  generalGuidanceMode === true sem `sections`   -> texto geral, igual para qualquer nome
 *   fica fora  chave da guarda neonatal sem `sections`       -> o corpo específico não é liberado
 *   entra      todo o resto (ficha escrita para aquele diagnóstico)
 * O que fica fora continua acessível em "Catálogo de diagnósticos e síndromes", no fim da página.
 *
 * O valor de cada opção é o rótulo do tópico, como o gerador já recebia (PaisGuide.resolve).
 * Carregar depois de /v304/b45.js. Sem armazenamento local e sem rede.
 */
(function () {
  'use strict';

  var campo = document.getElementById('diagnosis');
  var guia = window.PaisGuide;
  if (!campo || campo.tagName !== 'SELECT' || !guia || typeof guia.resolve !== 'function') return;
  var topicos = guia.catalogVisibleTopics20261028 || guia.topics;
  if (!Array.isArray(topicos) || !topicos.length) return;

  var TEXTO_INICIAL = 'Selecione o diagnóstico…';
  var GRUPO_AVULSO = 'Escolhido no catálogo — sem orientações específicas';
  var guardaNeonatal = window.PaisNeonatalGuard && Array.isArray(window.PaisNeonatalGuard.keys) ? window.PaisNeonatalGuard.keys : [];

  // Mesma normalização do gerador: sem acento, minúsculas, pontuação vira espaço.
  function norma(texto) {
    return String(texto == null ? '' : texto).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function temSecoes(t) { return Array.isArray(t.sections) && t.sections.length > 0; }
  function temFichaPropria(t) {
    if (!t || typeof t.label !== 'string' || !t.label.trim()) return false;
    if (t.catalogOnly === true) return false;
    if (t.generalGuidanceMode === true && !temSecoes(t)) return false;
    if (guardaNeonatal.indexOf(t.key) !== -1 && !temSecoes(t)) return false;
    return true;
  }
  function resolver(rotulo) { try { return guia.resolve(rotulo) || null; } catch (erro) { return null; } }
  function letraDe(chave) {
    var c = chave.charAt(0);
    if (c >= 'a' && c <= 'z') return c.toUpperCase();
    if (c >= '0' && c <= '9') return '0–9';
    return '#';
  }

  // Rótulos que só diferem por maiúsculas ou pontuação caem no mesmo tópico: o gerador decide qual vale.
  var porNorma = new Map();
  topicos.forEach(function (t) {
    if (!t || typeof t.label !== 'string') return;
    var chave = norma(t.label);
    if (!chave) return;
    var lista = porNorma.get(chave);
    if (lista) lista.push(t); else porNorma.set(chave, [t]);
  });

  var itens = [];
  porNorma.forEach(function (lista, chave) {
    var exibido = lista[0], efetivo = lista[0];
    if (lista.length > 1) {
      var r = resolver(lista[0].label);
      if (r) {
        efetivo = r;
        for (var i = 0; i < lista.length; i++) if (lista[i].key === r.key) { exibido = lista[i]; break; }
      }
    }
    if (temFichaPropria(efetivo)) itens.push({ rotulo: exibido.label, chave: chave, letra: letraDe(chave) });
  });

  var comparar;
  try { comparar = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true }).compare; }
  catch (erro) { comparar = function (a, b) { return a < b ? -1 : a > b ? 1 : 0; }; }
  var ordemDaLetra = function (letra) { return letra === '0–9' ? 0 : letra === '#' ? 2 : 1; };
  itens.sort(function (a, b) {
    return (ordemDaLetra(a.letra) - ordemDaLetra(b.letra)) ||
      (a.letra === b.letra ? 0 : (a.letra < b.letra ? -1 : 1)) ||
      comparar(a.rotulo, b.rotulo) ||
      (a.rotulo < b.rotulo ? -1 : a.rotulo > b.rotulo ? 1 : 0);
  });

  // Monta a lista: marcador vazio + um grupo por letra.
  var marcador = null;
  for (var k = 0; k < campo.options.length; k++) if (campo.options[k].value === '') { marcador = campo.options[k]; break; }
  if (!marcador) { marcador = document.createElement('option'); marcador.value = ''; }
  marcador.textContent = TEXTO_INICIAL;

  var fragmento = document.createDocumentFragment();
  var grupo = null, letraAtual = null;
  var valorPorNorma = new Map();
  var listados = new Set();
  itens.forEach(function (item) {
    if (item.letra !== letraAtual) {
      letraAtual = item.letra;
      grupo = document.createElement('optgroup');
      grupo.label = letraAtual;
      fragmento.appendChild(grupo);
    }
    var opcao = document.createElement('option');
    opcao.value = item.rotulo;
    opcao.textContent = item.rotulo;
    grupo.appendChild(opcao);
    valorPorNorma.set(item.chave, item.rotulo);
    listados.add(item.rotulo);
  });

  var descritor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  var lerValor = function () { return descritor && descritor.get ? descritor.get.call(campo) : ''; };
  var gravarValor = function (v) { if (descritor && descritor.set) descritor.set.call(campo, v); };

  campo.replaceChildren(marcador, fragmento);
  gravarValor('');

  // Diagnóstico escolhido por outro caminho (catálogo do fim da página) e que não está na lista:
  // entra como opção avulsa, para o gerador continuar recebendo exatamente o que recebia.
  var grupoAvulso = null;
  function removerAvulso() {
    if (grupoAvulso && grupoAvulso.parentNode) grupoAvulso.parentNode.removeChild(grupoAvulso);
    grupoAvulso = null;
  }
  function acomodar(valor) {
    var v = valor == null ? '' : String(valor);
    if (v === '') { removerAvulso(); return v; }
    if (listados.has(v)) { removerAvulso(); return v; }
    var igual = valorPorNorma.get(norma(v));
    if (igual) { removerAvulso(); return igual; }
    removerAvulso();
    grupoAvulso = document.createElement('optgroup');
    grupoAvulso.label = GRUPO_AVULSO;
    var opcao = document.createElement('option');
    opcao.value = v;
    opcao.textContent = v;
    grupoAvulso.appendChild(opcao);
    campo.insertBefore(grupoAvulso, marcador.nextSibling);
    return v;
  }
  if (descritor && descritor.get && descritor.set) {
    Object.defineProperty(campo, 'value', {
      configurable: true,
      enumerable: true,
      get: lerValor,
      set: function (valor) { var v = acomodar(valor); gravarValor(v); campo.title = v; }
    });
  }

  campo.addEventListener('change', function () {
    var escolhida = campo.selectedOptions && campo.selectedOptions[0];
    if (grupoAvulso && (!escolhida || escolhida.parentNode !== grupoAvulso)) removerAvulso();
    campo.title = lerValor();
  });
  if (campo.form) {
    campo.form.addEventListener('reset', function () {
      setTimeout(function () { removerAvulso(); campo.title = ''; }, 0);
    });
  }

  window.PaisDiagnosisSelect = Object.freeze({
    version: '2026-11-30',
    total: itens.length,
    catalog: topicos.length,
    labels: function () { return itens.map(function (item) { return item.rotulo; }); },
    hasOwnGuidance: temFichaPropria
  });
})();
