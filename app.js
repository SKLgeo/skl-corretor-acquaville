(() => {
    "use strict";
    const lots = window.SKL_DEMO_LOTES;
    const statusConfig = window.SKL_STATUS_CONFIG || {
        source_url: "",
        statuses: {}
    };
    const $ = id => document.getElementById(id);
    const elements = {
        quadra: $("quadraSelect"),
        lote: $("loteSelect"),
        form: $("lotSearchForm"),
        searchCard: $("searchCard"),
        searchToggle: $("searchToggleButton"),
        lotCard: $("lotCard"),
        lotTitle: $("lotTitle"),
        lotArea: $("lotArea"),
        lotAccess: $("lotAccess"),
        lotCoordinates: $("lotCoordinates"),
        distanceRow: $("distanceRow"),
        lotDistance: $("lotDistance"),
        googleMaps: $("googleMapsButton"),
        waze: $("wazeButton"),
        statusBadge: $("statusBadge"),
        commercialInfo: $("commercialInfo"),
        favorite: $("favoriteButton"),
        technicalReview: $("technicalReviewButton"),
        shareCard: $("shareCardButton"),
        savedDialog: $("savedDialog"),
        favoritesList: $("favoritesList"),
        historyList: $("historyList"),
        detailsDialog: $("detailsDialog"),
        detailsTitle: $("detailsTitle"),
        dimensionsList: $("dimensionsList"),
        reviewSection: $("reviewSection"),
        reviewList: $("reviewList"),
        commercialDialog: $("commercialDialog"),
        adminLotTitle: $("adminLotTitle"),
        adminStatus: $("adminStatusSelect"),
        adminValue: $("adminValueInput"),
        adminNote: $("adminNoteInput"),
        saveLocalStatus: $("saveLocalStatusButton"),
        syncStatus: $("syncStatusButton"),
        syncStatusText: $("syncStatusText"),
        install: $("installButton"),
        installAuth: $("installAuthButton"),
        installBox: document.querySelector(".install-box"),
        installDialog: $("installDialog"),
        installInstructions: $("installInstructions"),
        toast: $("toast"),
        offline: $("offlineBanner"),
        connectionBadge: $("connectionBadge"),
        mapa3dButton: $("mapa3dButton"),
        mapa3dOverlay: $("mapa3dOverlay"),
        mapa3dCloseButton: $("mapa3dCloseButton"),
        mapa3dContainer: $("mapa3dContainer"),
        mapa3dLoading: $("mapa3dLoading"),
        paymentInfoButton: $("paymentInfoButton"),
        paymentInfoOverlay: $("paymentInfoOverlay"),
        paymentInfoCloseButton: $("paymentInfoCloseButton"),
        paymentInfoContent: $("paymentInfoContent"),
        paymentInfoLoading: $("paymentInfoLoading")
    };
    let mapa3dInstance = null;
    let mapa3dDados = null;
    let formasPagamentoDados = null;
    const SERIE_TIPO_LABEL = { ato: "Ato", sinal: "Sinal", parcelas: "Parcelas", balao: "Balão", financiamento: "Financiamento", chaves: "Chaves", outro: "Outro" };
    const BANKING_TIPO_LABEL = { pix: "PIX", boleto: "Boleto", deposito: "Depósito/TED", outro: "Outro" };
    function formatMoneyBR(value) {
        const n = Number(value);
        if (!Number.isFinite(n)) return null;
        return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    }
    async function abrirFormasPagamento() {
        elements.paymentInfoOverlay.hidden = false;
        elements.paymentInfoLoading.hidden = false;
        elements.paymentInfoContent.innerHTML = "";
        if (!formasPagamentoDados) formasPagamentoDados = await window.SKLOnline.carregarFormasPagamento();
        elements.paymentInfoLoading.hidden = true;
        if (!formasPagamentoDados) {
            elements.paymentInfoOverlay.hidden = true;
            showToast("Formas de pagamento não disponíveis para este empreendimento.");
            return;
        }
        renderFormasPagamento(formasPagamentoDados);
    }
    function fecharFormasPagamento() {
        elements.paymentInfoOverlay.hidden = true;
    }
    function renderFormasPagamento(dados) {
        const parts = [];
        if (dados.planos.length) {
            parts.push('<h3 class="payment-section-title">Planos de pagamento</h3>');
            dados.planos.forEach(plano => {
                const series = (plano.planos_pagamento_series || []).map(serie => {
                    const label = SERIE_TIPO_LABEL[serie.tipo] || serie.tipo;
                    const detalhes = [];
                    if (serie.quantidade_parcelas) detalhes.push(`${serie.quantidade_parcelas}x`);
                    const valor = formatMoneyBR(serie.valor_total);
                    if (valor) detalhes.push(valor);
                    if (serie.indexador) detalhes.push(escapeHtml(serie.indexador));
                    if (serie.portador_cobranca) detalhes.push(escapeHtml(serie.portador_cobranca));
                    return `<li><strong>${escapeHtml(label)}</strong>${detalhes.length ? " · " + detalhes.join(" · ") : ""}${serie.observacao ? `<br><span class="payment-info-note">${escapeHtml(serie.observacao)}</span>` : ""}</li>`;
                }).join("");
                parts.push(`<article class="payment-plan-card"><h4>${escapeHtml(plano.nome)}</h4>${plano.descricao ? `<p>${escapeHtml(plano.descricao)}</p>` : ""}${series ? `<ul class="payment-series-list">${series}</ul>` : ""}</article>`);
            });
        }
        if (dados.bancos.length) {
            parts.push('<h3 class="payment-section-title">Dados bancários</h3>');
            dados.bancos.forEach(banco => {
                const label = BANKING_TIPO_LABEL[banco.tipo] || banco.tipo;
                const linhas = [];
                if (banco.tipo === "pix" && banco.chave_pix) linhas.push(`<strong>Chave PIX:</strong> ${escapeHtml(banco.chave_pix)}`);
                if (banco.banco_nome) linhas.push(`<strong>Banco:</strong> ${escapeHtml(banco.banco_nome)}`);
                if (banco.agencia) linhas.push(`<strong>Agência:</strong> ${escapeHtml(banco.agencia)}`);
                if (banco.conta) linhas.push(`<strong>Conta:</strong> ${escapeHtml(banco.conta)}`);
                if (banco.titular) linhas.push(`<strong>Titular:</strong> ${escapeHtml(banco.titular)}`);
                if (banco.documento_titular) linhas.push(`<strong>Documento:</strong> ${escapeHtml(banco.documento_titular)}`);
                if (banco.instrucoes) linhas.push(`<span class="payment-info-note">${escapeHtml(banco.instrucoes)}</span>`);
                parts.push(`<article class="banking-info-card"><span class="banking-info-badge">${escapeHtml(label)}</span><p>${linhas.join("<br>")}</p></article>`);
            });
        }
        elements.paymentInfoContent.innerHTML = parts.join("") || '<p class="payment-info-empty">Nenhuma informação cadastrada.</p>';
    }
    async function abrirMapa3D() {
        elements.mapa3dOverlay.hidden = false;
        document.documentElement.classList.add("mapa-aberto");
        elements.mapa3dLoading.hidden = false;
        if (!mapa3dDados) mapa3dDados = await window.SKLOnline.carregarMapa3D();
        if (!mapa3dDados) {
            elements.mapa3dOverlay.hidden = true;
            document.documentElement.classList.remove("mapa-aberto");
            showToast("Mapa interativo não disponível para este empreendimento.");
            return;
        }
        mapa3dInstance = window.SKLMapaImagem.init(elements.mapa3dContainer, {
            imagemUrl: mapa3dDados.imagem_url,
            larguraPx: mapa3dDados.largura_px,
            alturaPx: mapa3dDados.altura_px,
            pontos: mapa3dDados.pontos,
            statusPorId: mapa3dDados.statusPorId,
            onSelecionar(loteId) {
                const info = mapa3dDados.quadraLotePorId.get(loteId);
                if (!info) return;
                fecharMapa3D();
                selectLot(info.quadra, info.lote, true);
            },
            onAbrirInformativo(ponto) {
                mostrarPontoInformativo(ponto);
            }
        });
        elements.mapa3dLoading.hidden = true;
    }
    let pontoInfoImagens = [];
    let pontoInfoIndice = 0;
    function imagensDoPonto(ponto) {
        if (Array.isArray(ponto.imagens) && ponto.imagens.length) return ponto.imagens;
        return ponto.imagem_url ? [ponto.imagem_url] : [];
    }
    function atualizarFotoPontoInfo() {
        const img = $("pontoInfoImagem");
        const total = pontoInfoImagens.length;
        if (total === 0) {
            img.hidden = true;
        } else {
            img.src = pontoInfoImagens[pontoInfoIndice];
            img.hidden = false;
        }
        $("pontoInfoContador").textContent = total > 1 ? `${pontoInfoIndice + 1} / ${total}` : "";
        $("pontoInfoPrevButton").hidden = total <= 1;
        $("pontoInfoNextButton").hidden = total <= 1;
    }
    function mostrarPontoInformativo(ponto) {
        const dialog = $("pontoInfoDialog");
        if (!dialog) return;
        $("pontoInfoTitulo").textContent = ponto.titulo || "Ponto de interesse";
        pontoInfoImagens = imagensDoPonto(ponto);
        pontoInfoIndice = 0;
        atualizarFotoPontoInfo();
        dialog.showModal();
    }
    $("pontoInfoPrevButton")?.addEventListener("click", () => {
        pontoInfoIndice = (pontoInfoIndice - 1 + pontoInfoImagens.length) % pontoInfoImagens.length;
        atualizarFotoPontoInfo();
    });
    $("pontoInfoNextButton")?.addEventListener("click", () => {
        pontoInfoIndice = (pontoInfoIndice + 1) % pontoInfoImagens.length;
        atualizarFotoPontoInfo();
    });
    function fecharMapa3D() {
        elements.mapa3dOverlay.hidden = true;
        document.documentElement.classList.remove("mapa-aberto");
        if (mapa3dInstance) {
            mapa3dInstance.destruir();
            mapa3dInstance = null;
        }
        mapa3dDados = null;
    }
    if (!lots || !Array.isArray(lots.features)) {
        document.body.innerHTML = '<main class="fatal-error">Não foi possível carregar a base de lotes.</main>';
        return;
    }
    if (!window.L) {
        document.body.innerHTML = '<main class="fatal-error">O mapa não carregou. Verifique sua conexão e tente novamente.</main>';
        return;
    }
    const STORAGE = {
        favorites: "sklaqv_favorites_v1",
        history: "sklaqv_history_v1",
        localStatus: "sklaqv_local_status_v1",
        remoteStatus: "sklaqv_remote_status_v1"
    };
    const STATUS = {
        nao_informado: {
            label: "Situação não informada",
            color: "#708189",
            fill: "#708189"
        },
        disponivel: {
            label: "Disponível",
            color: "#19e065",
            fill: "#19e065"
        },
        reservado: {
            label: "Reservado",
            color: "#d59a22",
            fill: "#d59a22"
        },
        vendido: {
            label: "Vendido",
            color: "#ff2222",
            fill: "#ff2222"
        },
        bloqueado: {
            label: "Bloqueado",
            color: "#477fa4",
            fill: "#477fa4"
        }
    };
    const featuresByKey = new Map;
    const layersByKey = new Map;
    const quadras = new Map;
    let selectedFeature = null;
    let selectedLayer = null;
    let selectedKey = null;
    let accessMarker = null;
    let userPosition = null;
    let userMarker = null;
    let accuracyCircle = null;
    let activeBasemap = "satellite";
    let deferredInstallPrompt = null;
    let toastTimer = null;
    let favorites = new Set(readStoredArray(STORAGE.favorites));
    let recentHistory = readStoredArray(STORAGE.history).slice(0, 12);
    let localStatuses = {};
    let remoteState = readStoredObject(STORAGE.remoteStatus);
    let remoteStatuses = remoteState.records || statusConfig.statuses || {};
    let remoteUpdatedAt = remoteState.updatedAt || statusConfig.updated_at || null;
    const isNativeAndroid = new URLSearchParams(location.search).get("native") === "android" || Boolean(window.NativeBridge);
    const map = L.map("map", {
        zoomControl: false,
        minZoom: 14,
        maxZoom: 21,
        preferCanvas: true
    });
    // Esri por baixo + Google (se houver chave em satelite-config.js) só na área dos lotes.
    const satelliteLayer = window.SKLSatelite ? window.SKLSatelite.criarCamada(L, map, {
        limites: () => lotLayer.getBounds(),
        atribuicaoEsri: "Imagem © Esri e colaboradores"
    }) : L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
        minZoom: 0,
        maxZoom: 21,
        maxNativeZoom: 19,
        attribution: "Imagem © Esri e colaboradores"
    });
    const streetLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        minZoom: 0,
        maxZoom: 21,
        maxNativeZoom: 19,
        attribution: "© OpenStreetMap"
    });
    satelliteLayer.addTo(map);
    const lotLayer = L.geoJSON(lots, {
        style: feature => styleForFeature(feature, false),
        onEachFeature(feature, layer) {
            const {quadra: quadra, lote: lote} = feature.properties;
            const key = lotKey(quadra, lote);
            featuresByKey.set(key, feature);
            layersByKey.set(key, layer);
            if (!quadras.has(quadra)) quadras.set(quadra, []);
            quadras.get(quadra).push(lote);
            updateLayerTooltip(feature, layer);
            layer.on("click", () => selectLot(quadra, lote, true));
        }
    }).addTo(map);
    const labelsLayer = L.layerGroup();
    lots.features.forEach(feature => {
        const {quadra: quadra, lote: lote, center: center} = feature.properties;
        labelsLayer.addLayer(L.marker([ center[1], center[0] ], {
            interactive: false,
            keyboard: false,
            icon: L.divIcon({
                className: "lot-label-wrap",
                html: `<span class="lot-label" title="Quadra ${quadra}, Lote ${lote}">${lote}</span>`,
                iconSize: [ 1, 1 ],
                iconAnchor: [ 0, 0 ]
            })
        }));
    });
    const fullBounds = lotLayer.getBounds();
    map.fitBounds(fullBounds, {
        paddingTopLeft: [ 20, 235 ],
        paddingBottomRight: [ 20, 60 ]
    });
    map.on("zoomend", updateLabelsVisibility);
    updateLabelsVisibility();
    populateQuadras();
    restoreLotFromUrl();
    updateOnlineState();
    updateSyncStatusText();
    elements.quadra.addEventListener("change", () => populateLots(Number(elements.quadra.value)));
    elements.form.addEventListener("submit", event => {
        event.preventDefault();
        const quadra = Number(elements.quadra.value);
        const lote = Number(elements.lote.value);
        if (!quadra || !lote) {
            showToast("Selecione a quadra e o lote.");
            return;
        }
        selectLot(quadra, lote, true);
        toggleSearchCard(false);
    });
    elements.searchToggle.addEventListener("click", () => toggleSearchCard(true));
    $("closeSearchButton").addEventListener("click", () => toggleSearchCard(false));
    $("showAllButton").addEventListener("click", () => {
        showAllLots();
        toggleSearchCard(false);
    });
    $("closeLotCard").addEventListener("click", clearSelection);
    $("basemapButton").addEventListener("click", toggleBasemap);
    $("locateButton").addEventListener("click", locateUser);
    $("zoomInButton").addEventListener("click", () => map.zoomIn());
    $("zoomOutButton").addEventListener("click", () => map.zoomOut());
    $("savedButton").addEventListener("click", openSavedDialog);
    $("commercialButton").addEventListener("click", openCommercialDialog);
    elements.mapa3dButton.addEventListener("click", abrirMapa3D);
    elements.mapa3dCloseButton.addEventListener("click", fecharMapa3D);
    elements.paymentInfoButton.addEventListener("click", abrirFormasPagamento);
    elements.paymentInfoCloseButton.addEventListener("click", fecharFormasPagamento);
    $("clearHistoryButton").addEventListener("click", clearRecentHistory);
    elements.syncStatus.addEventListener("click", () => syncRemoteStatuses(true));
    elements.saveLocalStatus.addEventListener("click", saveLocalCommercialRecord);
    elements.favorite.addEventListener("click", toggleFavorite);
    elements.technicalReview.addEventListener("click", openDetailsDialog);
    elements.shareCard.addEventListener("click", shareCommercialCard);
    document.querySelectorAll(".dialog-close").forEach(button => {
        button.addEventListener("click", () => button.closest("dialog")?.close());
    });
    window.addEventListener("online", () => {
        updateOnlineState();
        if (window.SKLOnline) syncRemoteStatuses(false);
    });
    window.addEventListener("offline", updateOnlineState);
    function lotKey(quadra, lote) {
        return `Q${Number(quadra)}-L${Number(lote)}`;
    }
    function readStoredArray(key) {
        try {
            const value = JSON.parse(localStorage.getItem(key) || "[]");
            return Array.isArray(value) ? value : [];
        } catch {
            return [];
        }
    }
    function readStoredObject(key) {
        try {
            const value = JSON.parse(localStorage.getItem(key) || "{}");
            return value && typeof value === "object" && !Array.isArray(value) ? value : {};
        } catch {
            return {};
        }
    }
    function normalizeStatus(value) {
        const normalized = String(value || "nao_informado").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[\s-]+/g, "_");
        return STATUS[normalized] ? normalized : "nao_informado";
    }
    function commercialRecordFor(key) {
        const remote = remoteStatuses[key] || {};
        return {
            status: normalizeStatus(remote.status),
            valor: remote.valor ?? "",
            observacao: remote.observacao ?? "",
            atualizado_em: remote.atualizado_em ?? remote.updated_at ?? "",
            source: Object.keys(remote).length ? "central" : "cache"
        };
    }
    function styleForFeature(feature, selected) {
        if (selected) {
            return {
                color: "#ffe09f",
                weight: 4,
                opacity: 1,
                fillColor: "#d7ae72",
                fillOpacity: .5
            };
        }
        const {quadra: quadra, lote: lote} = feature.properties;
        const state = STATUS[commercialRecordFor(lotKey(quadra, lote)).status];
        return {
            color: state.color,
            weight: 2,
            opacity: 1,
            fillColor: state.fill,
            fillOpacity: .55
        };
    }
    function updateLayerTooltip(feature, layer) {
        const {quadra: quadra, lote: lote} = feature.properties;
        const record = commercialRecordFor(lotKey(quadra, lote));
        layer.bindTooltip(`Quadra ${quadra} · Lote ${lote}<br><strong>${STATUS[record.status].label}</strong>`, {
            sticky: true,
            direction: "top"
        });
    }
    function applyCommercialStyles() {
        lots.features.forEach(feature => {
            const key = lotKey(feature.properties.quadra, feature.properties.lote);
            const layer = layersByKey.get(key);
            if (!layer) return;
            layer.setStyle(styleForFeature(feature, key === selectedKey));
            updateLayerTooltip(feature, layer);
        });
        if (selectedFeature) {
            updateLotCard(selectedFeature);
            window.SKLReserva?.atualizar?.();
        }
    }
    function populateQuadras() {
        [ ...quadras.keys() ].sort((a, b) => a - b).forEach(quadra => {
            elements.quadra.add(new Option(`Quadra ${quadra}`, String(quadra)));
        });
    }
    function toggleSearchCard(open) {
        elements.searchCard.hidden = !open;
        elements.searchToggle.hidden = open;
    }
    function populateLots(quadra, selectedLote = null) {
        elements.lote.replaceChildren(new Option("Selecione", ""));
        const available = quadras.get(quadra) || [];
        [ ...available ].sort((a, b) => a - b).forEach(lote => {
            elements.lote.add(new Option(`Lote ${lote}`, String(lote)));
        });
        elements.lote.disabled = available.length === 0;
        if (selectedLote && available.includes(selectedLote)) elements.lote.value = String(selectedLote);
    }
    function selectLot(quadra, lote, moveMap = false) {
        const key = lotKey(quadra, lote);
        const feature = featuresByKey.get(key);
        const layer = layersByKey.get(key);
        if (!feature || !layer) {
            showToast("Lote não encontrado na base.");
            return;
        }
        if (selectedLayer && selectedFeature) selectedLayer.setStyle(styleForFeature(selectedFeature, false));
        selectedFeature = feature;
        selectedLayer = layer;
        selectedKey = key;
        layer.setStyle(styleForFeature(feature, true));
        layer.bringToFront();
        elements.quadra.value = String(quadra);
        populateLots(quadra, lote);
        recordHistory(key);
        updateLotCard(feature);
        window.SKLReserva?.atualizar?.();
        updateAdminPanel();
        updateLotUrl(quadra, lote);
        if (moveMap) {
            map.fitBounds(layer.getBounds(), {
                paddingTopLeft: [ 35, window.innerWidth <= 700 ? 245 : 260 ],
                paddingBottomRight: [ 35, window.innerWidth <= 700 ? 390 : 80 ],
                maxZoom: 20,
                animate: true
            });
        }
    }
    function updateLotCard(feature) {
        const props = feature.properties;
        const {quadra: quadra, lote: lote, area_m2: area, center: center, access: access} = props;
        const record = commercialRecordFor(lotKey(quadra, lote));
        const destination = access ? {
            latitude: access.latitude,
            longitude: access.longitude
        } : {
            latitude: center[1],
            longitude: center[0]
        };
        elements.lotTitle.textContent = `Quadra ${quadra} · Lote ${lote}`;
        elements.lotArea.textContent = `${formatNumber(area)} m²`;
        elements.lotCoordinates.textContent = `${destination.latitude.toFixed(6)}, ${destination.longitude.toFixed(6)}`;
        if (access) {
            const review = access.confidence === "pendente_revisao" ? " · estimado, revisar" : "";
            elements.lotAccess.textContent = `${access.label}${review}`;
        } else {
            elements.lotAccess.textContent = "Centro do lote · memorial sem via nomeada";
        }
        const routeUrl = `https://www.google.com/maps/dir/?api=1&destination=${destination.latitude},${destination.longitude}&travelmode=driving`;
        elements.googleMaps.href = routeUrl;
        elements.waze.href = `https://www.waze.com/ul?ll=${destination.latitude},${destination.longitude}&navigate=yes`;
        elements.statusBadge.className = `status-badge status-${record.status}`;
        elements.statusBadge.textContent = STATUS[record.status].label;
        const commercialParts = [];
        if (record.valor) commercialParts.push(`<strong>Valor:</strong> ${escapeHtml(record.valor)}`);
        if (record.observacao) commercialParts.push(`<strong>Observação:</strong> ${escapeHtml(record.observacao)}`);
        elements.commercialInfo.innerHTML = commercialParts.join("<br>");
        elements.commercialInfo.hidden = commercialParts.length === 0;
        elements.favorite.classList.toggle("active", favorites.has(selectedKey));
        elements.favorite.textContent = favorites.has(selectedKey) ? "★" : "☆";
        elements.favorite.setAttribute("aria-label", favorites.has(selectedKey) ? "Remover dos favoritos" : "Adicionar aos favoritos");
        const reviewNotes = props.technical_review || [];
        elements.technicalReview.hidden = reviewNotes.length === 0;
        if (accessMarker) map.removeLayer(accessMarker);
        accessMarker = null;
        if (access) {
            accessMarker = L.marker([ access.latitude, access.longitude ], {
                title: "Ponto de navegação pela testada",
                icon: L.divIcon({
                    className: "",
                    html: '<div class="access-marker"></div>',
                    iconSize: [ 20, 20 ],
                    iconAnchor: [ 10, 20 ]
                })
            }).addTo(map).bindPopup(`Destino pela testada: ${escapeHtml(access.label)}`);
        }
        elements.lotCard.hidden = false;
        elements.connectionBadge.hidden = true;
        updateDistance();
    }
    function clearSelection() {
        if (selectedLayer && selectedFeature) selectedLayer.setStyle(styleForFeature(selectedFeature, false));
        selectedFeature = null;
        selectedLayer = null;
        selectedKey = null;
        if (accessMarker) map.removeLayer(accessMarker);
        accessMarker = null;
        elements.lotCard.hidden = true;
        elements.connectionBadge.hidden = false;
        const url = new URL(location.href);
        url.searchParams.delete("quadra");
        url.searchParams.delete("lote");
        history.replaceState({}, "", url);
        updateAdminPanel();
    }
    function showAllLots() {
        clearSelection();
        elements.quadra.value = "";
        populateLots(0);
        map.fitBounds(fullBounds, {
            paddingTopLeft: [ 20, 235 ],
            paddingBottomRight: [ 20, 60 ],
            animate: true
        });
    }
    function toggleBasemap() {
        if (activeBasemap === "satellite") {
            map.removeLayer(satelliteLayer);
            streetLayer.addTo(map);
            activeBasemap = "street";
            elements.connectionBadge.textContent = "Mapa de ruas";
            showToast("Mapa de ruas ativado.");
        } else {
            map.removeLayer(streetLayer);
            satelliteLayer.addTo(map);
            activeBasemap = "satellite";
            elements.connectionBadge.textContent = "Imagem de satélite";
            showToast("Imagem de satélite ativada.");
        }
        lotLayer.bringToFront();
    }
    function updateLabelsVisibility() {
        if (map.getZoom() >= 18) {
            if (!map.hasLayer(labelsLayer)) labelsLayer.addTo(map);
        } else if (map.hasLayer(labelsLayer)) {
            map.removeLayer(labelsLayer);
        }
    }
    function locateUser() {
        if (!navigator.geolocation) {
            showToast("Este aparelho não disponibiliza localização.");
            return;
        }
        showToast("Obtendo sua localização…");
        navigator.geolocation.getCurrentPosition(({coords: coords}) => {
            userPosition = {
                latitude: coords.latitude,
                longitude: coords.longitude,
                accuracy: coords.accuracy
            };
            const latlng = [ coords.latitude, coords.longitude ];
            if (userMarker) map.removeLayer(userMarker);
            if (accuracyCircle) map.removeLayer(accuracyCircle);
            userMarker = L.marker(latlng, {
                title: "Sua localização",
                icon: L.divIcon({
                    className: "",
                    html: '<div class="user-location-marker"></div>',
                    iconSize: [ 18, 18 ],
                    iconAnchor: [ 9, 9 ]
                })
            }).addTo(map).bindPopup("Sua localização atual");
            accuracyCircle = L.circle(latlng, {
                radius: Math.min(coords.accuracy, 150),
                color: "#2589ff",
                weight: 1,
                fillColor: "#2589ff",
                fillOpacity: .12
            }).addTo(map);
            map.setView(latlng, Math.max(map.getZoom(), 18), {
                animate: true
            });
            updateDistance();
            showToast(`Localização encontrada${coords.accuracy ? ` · precisão aproximada: ${Math.round(coords.accuracy)} m` : ""}.`);
        }, error => {
            const messages = {
                1: "Permita o acesso à localização nas configurações.",
                2: "Não foi possível determinar sua localização agora.",
                3: "A localização demorou demais. Tente novamente."
            };
            showToast(messages[error.code] || "Falha ao obter sua localização.");
        }, {
            enableHighAccuracy: true,
            timeout: 15e3,
            maximumAge: 1e4
        });
    }
    function updateDistance() {
        if (!selectedFeature || !userPosition) {
            elements.distanceRow.hidden = true;
            return;
        }
        const props = selectedFeature.properties;
        const destination = props.access ? [ props.access.latitude, props.access.longitude ] : [ props.center[1], props.center[0] ];
        const distance = distanceMeters(userPosition.latitude, userPosition.longitude, destination[0], destination[1]);
        elements.lotDistance.textContent = distance < 1e3 ? `${Math.round(distance)} m` : `${(distance / 1e3).toLocaleString("pt-BR", {
            maximumFractionDigits: 2
        })} km`;
        elements.distanceRow.hidden = false;
    }
    function distanceMeters(lat1, lon1, lat2, lon2) {
        const toRad = value => value * Math.PI / 180;
        const radius = 6371008.8;
        const dLat = toRad(lat2 - lat1);
        const dLon = toRad(lon2 - lon1);
        const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
        return radius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }
    function formatNumber(value) {
        return Number(value).toLocaleString("pt-BR", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }
    function updateLotUrl(quadra, lote) {
        const url = new URL(location.href);
        url.searchParams.set("quadra", quadra);
        url.searchParams.set("lote", lote);
        history.replaceState({}, "", url);
    }
    function restoreLotFromUrl() {
        const params = new URLSearchParams(location.search);
        const quadra = Number(params.get("quadra"));
        const lote = Number(params.get("lote"));
        if (quadra && lote && featuresByKey.has(lotKey(quadra, lote))) selectLot(quadra, lote, true);
    }
    function toggleFavorite() {
        if (!selectedKey) return;
        if (favorites.has(selectedKey)) {
            favorites.delete(selectedKey);
            showToast("Lote removido dos favoritos.");
        } else {
            favorites.add(selectedKey);
            showToast("Lote adicionado aos favoritos.");
        }
        localStorage.setItem(STORAGE.favorites, JSON.stringify([ ...favorites ]));
        updateLotCard(selectedFeature);
    }
    function recordHistory(key) {
        recentHistory = [ key, ...recentHistory.filter(item => item !== key) ].slice(0, 12);
        localStorage.setItem(STORAGE.history, JSON.stringify(recentHistory));
    }
    function clearRecentHistory() {
        recentHistory = [];
        localStorage.setItem(STORAGE.history, "[]");
        renderSavedLists();
    }
    function openSavedDialog() {
        renderSavedLists();
        if (!elements.savedDialog.open) elements.savedDialog.showModal();
    }
    function renderSavedLists() {
        renderLotList(elements.favoritesList, [ ...favorites ], "Nenhum lote favorito ainda.");
        renderLotList(elements.historyList, recentHistory, "Nenhum lote consultado recentemente.");
    }
    function renderLotList(container, keys, emptyText) {
        container.replaceChildren();
        const valid = keys.filter(key => featuresByKey.has(key));
        if (!valid.length) {
            const empty = document.createElement("div");
            empty.className = "lot-list-empty";
            empty.textContent = emptyText;
            container.append(empty);
            return;
        }
        valid.forEach(key => {
            const feature = featuresByKey.get(key);
            const {quadra: quadra, lote: lote, area_m2: area_m2} = feature.properties;
            const record = commercialRecordFor(key);
            const button = document.createElement("button");
            button.className = "lot-list-button";
            button.type = "button";
            button.innerHTML = `<span><strong>Quadra ${quadra} · Lote ${lote}</strong><br><small>${formatNumber(area_m2)} m²</small></span><small>${STATUS[record.status].label}</small>`;
            button.addEventListener("click", () => {
                button.closest("dialog")?.close();
                selectLot(quadra, lote, true);
            });
            container.append(button);
        });
    }
    function openDetailsDialog() {
        if (!selectedFeature) {
            showToast("Selecione um lote primeiro.");
            return;
        }
        const props = selectedFeature.properties;
        elements.detailsTitle.textContent = `Quadra ${props.quadra} · Lote ${props.lote}`;
        elements.dimensionsList.replaceChildren();
        (props.dimensions || []).forEach(segment => {
            const row = document.createElement("div");
            row.className = "dimension-row";
            row.innerHTML = `<span>Vértices ${escapeHtml(segment.from)}–${escapeHtml(segment.to)}</span><span>${escapeHtml(segment.label)}</span><strong>${formatNumber(segment.length_m)} m</strong>`;
            elements.dimensionsList.append(row);
        });
        const notes = props.technical_review || [];
        elements.reviewList.replaceChildren();
        notes.forEach(note => {
            const item = document.createElement("li");
            item.textContent = note;
            elements.reviewList.append(item);
        });
        elements.reviewSection.hidden = notes.length === 0;
        if (!elements.detailsDialog.open) elements.detailsDialog.showModal();
    }
    function openCommercialDialog() {
        updateAdminPanel();
        updateSyncStatusText();
        if (!elements.commercialDialog.open) elements.commercialDialog.showModal();
    }
    function updateAdminPanel() {
        const enabled = Boolean(selectedFeature);
        [ elements.adminStatus, elements.adminValue, elements.adminNote, elements.saveLocalStatus ].forEach(element => {
            element.disabled = !enabled;
        });
        if (!enabled) {
            elements.adminLotTitle.textContent = "Selecione um lote no mapa";
            elements.adminStatus.value = "nao_informado";
            elements.adminValue.value = "";
            elements.adminNote.value = "";
            return;
        }
        const props = selectedFeature.properties;
        const record = commercialRecordFor(selectedKey);
        elements.adminLotTitle.textContent = `Quadra ${props.quadra} · Lote ${props.lote}`;
        elements.adminStatus.value = record.status;
        elements.adminValue.value = record.valor;
        elements.adminNote.value = record.observacao;
    }
    function saveLocalCommercialRecord() {
        showToast("A situação oficial somente pode ser alterada pela Central de Vendas.");
    }
    async function syncRemoteStatuses(showFeedback) {
        if (!window.SKLOnline) return;
        return window.SKLOnline.sync(showFeedback);
    }
    function parseStatusPayload(text) {
        const trimmed = text.trim();
        if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
            const parsed = JSON.parse(trimmed);
            if (Array.isArray(parsed)) return recordsFromRows(parsed);
            if (parsed.statuses && typeof parsed.statuses === "object") {
                const records = {};
                Object.entries(parsed.statuses).forEach(([key, value]) => {
                    if (featuresByKey.has(key)) records[key] = normalizeRecord(value);
                });
                return records;
            }
        }
        const rows = parseDelimitedText(trimmed);
        if (rows.length < 2) return {};
        const headers = rows[0].map(normalizeHeader);
        return recordsFromRows(rows.slice(1).map(row => Object.fromEntries(headers.map((header, index) => [ header, row[index] || "" ]))));
    }
    function recordsFromRows(rows) {
        const records = {};
        rows.forEach(row => {
            const quadra = Number(row.quadra ?? row.Quadra);
            const lote = Number(row.lote ?? row.Lote);
            const key = lotKey(quadra, lote);
            if (!quadra || !lote || !featuresByKey.has(key)) return;
            records[key] = normalizeRecord(row);
        });
        return records;
    }
    function normalizeRecord(record) {
        return {
            status: normalizeStatus(record.status ?? record.situacao),
            valor: String(record.valor ?? "").trim(),
            observacao: String(record.observacao ?? record.obs ?? "").trim(),
            atualizado_em: String(record.atualizado_em ?? record.atualizacao ?? "").trim()
        };
    }
    function normalizeHeader(value) {
        return String(value || "").replace(/^\ufeff/, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[\s-]+/g, "_");
    }
    function parseDelimitedText(text) {
        const firstLine = text.split(/\r?\n/, 1)[0];
        const delimiter = (firstLine.match(/;/g) || []).length >= (firstLine.match(/,/g) || []).length ? ";" : ",";
        const rows = [];
        let row = [];
        let value = "";
        let quoted = false;
        for (let index = 0; index < text.length; index += 1) {
            const char = text[index];
            if (char === '"') {
                if (quoted && text[index + 1] === '"') {
                    value += '"';
                    index += 1;
                } else {
                    quoted = !quoted;
                }
            } else if (char === delimiter && !quoted) {
                row.push(value);
                value = "";
            } else if ((char === "\n" || char === "\r") && !quoted) {
                if (char === "\r" && text[index + 1] === "\n") index += 1;
                row.push(value);
                if (row.some(cell => cell.trim())) rows.push(row);
                row = [];
                value = "";
            } else {
                value += char;
            }
        }
        row.push(value);
        if (row.some(cell => cell.trim())) rows.push(row);
        return rows;
    }
    function updateSyncStatusText() {
        const count = Object.keys(remoteStatuses).length;
        const date = remoteUpdatedAt ? new Date(remoteUpdatedAt).toLocaleString("pt-BR") : "ainda não sincronizada";
        elements.syncStatusText.textContent = `${count} lotes em cache · última atualização: ${date}.`;
    }
    async function shareCommercialCard() {
        if (!selectedFeature) return;
        showToast("Preparando ficha comercial…");
        try {
            const canvas = await buildCommercialCard(selectedFeature);
            const props = selectedFeature.properties;
            const filename = `Acquaville_Q${String(props.quadra).padStart(2, "0")}_L${String(props.lote).padStart(2, "0")}.png`;
            const destination = props.access ? [ props.access.latitude, props.access.longitude ] : [ props.center[1], props.center[0] ];
            const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${destination[0]},${destination[1]}`;
            const text = `Acquaville Thermas Residence Resort · Quadra ${props.quadra}, Lote ${props.lote} · ${formatNumber(props.area_m2)} m²\nNavegação: ${mapsUrl}\nLocalização para orientação comercial e navegação; não substitui demarcação física ou levantamento técnico.`;
            if (window.NativeBridge?.shareCard) {
                window.NativeBridge.shareCard(canvas.toDataURL("image/png"), filename, text);
                return;
            }
            const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png", .95));
            const file = new File([ blob ], filename, {
                type: "image/png"
            });
            if (navigator.share && navigator.canShare?.({
                files: [ file ]
            })) {
                await navigator.share({
                    title: filename,
                    text: text,
                    files: [ file ]
                });
                return;
            }
            const link = document.createElement("a");
            link.download = filename;
            link.href = URL.createObjectURL(blob);
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 1e3);
            showToast("Ficha comercial gerada.");
        } catch (error) {
            showToast("Não foi possível gerar a ficha comercial.");
        }
    }
    async function buildCommercialCard(feature) {
        const props = feature.properties;
        const record = commercialRecordFor(lotKey(props.quadra, props.lote));
        const state = STATUS[record.status];
        const canvas = document.createElement("canvas");
        canvas.width = 1080;
        canvas.height = 1350;
        const context = canvas.getContext("2d");
        const gradient = context.createLinearGradient(0, 0, 1080, 1350);
        gradient.addColorStop(0, "#f7f4ec");
        gradient.addColorStop(1, "#e8dfcf");
        context.fillStyle = gradient;
        context.fillRect(0, 0, 1080, 1350);
        context.fillStyle = "#052f3c";
        context.fillRect(0, 0, 1080, 260);
        try {
            const logo = await loadImage("assets/logo-symbol.png");
            context.drawImage(logo, 70, 58, 132, 132);
        } catch {}
        context.fillStyle = "#ffffff";
        context.font = "700 31px sans-serif";
        context.fillText("LOTEAMENTO", 235, 92);
        context.font = "500 76px Georgia, serif";
        context.fillText("ACQUAVILLE", 230, 160);
        context.font = "700 25px sans-serif";
        context.letterSpacing = "6px";
        context.fillText("THERMAS RESIDENCE RESORT", 235, 205);
        context.fillStyle = "#063f50";
        context.font = "800 28px sans-serif";
        context.fillText("FICHA COMERCIAL", 70, 325);
        context.font = "700 54px sans-serif";
        context.fillText(`QUADRA ${props.quadra} · LOTE ${props.lote}`, 70, 390);
        drawRoundedRect(context, 70, 425, 300, 62, 31, state.fill);
        context.fillStyle = "#ffffff";
        context.font = "800 24px sans-serif";
        context.fillText(state.label.toUpperCase(), 94, 465);
        drawLotShape(context, feature.geometry.coordinates[0], 80, 530, 920, 380);
        const cards = [ [ "ÁREA", `${formatNumber(props.area_m2)} m²` ], [ "PERÍMETRO", props.perimeter_m ? `${formatNumber(props.perimeter_m)} m` : "—" ], [ "TESTADA VIÁRIA", props.frontage_m ? `${formatNumber(props.frontage_m)} m` : "Não indicada" ] ];
        cards.forEach(([label, value], index) => {
            const x = 70 + index * 320;
            drawRoundedRect(context, x, 950, 290, 118, 18, "#ffffff");
            context.fillStyle = "#66777c";
            context.font = "700 18px sans-serif";
            context.fillText(label, x + 22, 986);
            context.fillStyle = "#052f3c";
            context.font = "800 30px sans-serif";
            context.fillText(value, x + 22, 1034);
        });
        context.fillStyle = "#063f50";
        context.font = "800 21px sans-serif";
        context.fillText("PONTO DE NAVEGAÇÃO", 70, 1126);
        context.fillStyle = "#19323a";
        context.font = "600 24px sans-serif";
        const accessText = props.access ? props.access.label : "Centro do lote — memorial sem via pública nomeada";
        wrapText(context, accessText, 70, 1162, 940, 31, 2);
        if (record.valor) {
            context.fillStyle = "#9a7042";
            context.font = "800 25px sans-serif";
            context.fillText(`VALOR: ${record.valor}`, 70, 1238);
        }
        context.fillStyle = "#6f6f68";
        context.font = "500 16px sans-serif";
        wrapText(context, "Localização para orientação comercial e navegação. Não substitui demarcação física ou levantamento técnico dos limites.", 70, 1285, 940, 22, 2);
        return canvas;
    }
    function drawLotShape(context, coordinates, x, y, width, height) {
        const longitudes = coordinates.map(point => point[0]);
        const latitudes = coordinates.map(point => point[1]);
        const minX = Math.min(...longitudes);
        const maxX = Math.max(...longitudes);
        const minY = Math.min(...latitudes);
        const maxY = Math.max(...latitudes);
        const rangeX = Math.max(maxX - minX, 1e-9);
        const rangeY = Math.max(maxY - minY, 1e-9);
        const scale = Math.min((width - 80) / rangeX, (height - 60) / rangeY);
        const shapeWidth = rangeX * scale;
        const shapeHeight = rangeY * scale;
        const offsetX = x + (width - shapeWidth) / 2;
        const offsetY = y + (height - shapeHeight) / 2;
        drawRoundedRect(context, x, y, width, height, 24, "#ffffff");
        context.beginPath();
        coordinates.forEach((point, index) => {
            const px = offsetX + (point[0] - minX) * scale;
            const py = offsetY + (maxY - point[1]) * scale;
            if (index === 0) context.moveTo(px, py); else context.lineTo(px, py);
        });
        context.closePath();
        context.fillStyle = "rgba(15,97,116,.22)";
        context.fill();
        context.strokeStyle = "#063f50";
        context.lineWidth = 9;
        context.lineJoin = "round";
        context.stroke();
    }
    function drawRoundedRect(context, x, y, width, height, radius, color) {
        context.beginPath();
        context.roundRect(x, y, width, height, radius);
        context.fillStyle = color;
        context.fill();
    }
    function wrapText(context, text, x, y, maxWidth, lineHeight, maxLines) {
        const words = String(text).split(/\s+/);
        let line = "";
        let lineNumber = 0;
        for (let index = 0; index < words.length; index += 1) {
            const test = line ? `${line} ${words[index]}` : words[index];
            if (context.measureText(test).width > maxWidth && line) {
                context.fillText(line, x, y + lineNumber * lineHeight);
                line = words[index];
                lineNumber += 1;
                if (lineNumber >= maxLines - 1) break;
            } else {
                line = test;
            }
        }
        if (lineNumber < maxLines) context.fillText(line, x, y + lineNumber * lineHeight);
    }
    function loadImage(src) {
        return new Promise((resolve, reject) => {
            const image = new Image;
            image.onload = () => resolve(image);
            image.onerror = reject;
            image.src = src;
        });
    }
    function updateOnlineState() {
        elements.offline.hidden = navigator.onLine;
    }
    function escapeHtml(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        }[character]));
    }
    function showToast(message) {
        clearTimeout(toastTimer);
        elements.toast.textContent = message;
        elements.toast.hidden = false;
        toastTimer = setTimeout(() => {
            elements.toast.hidden = true;
        }, 3800);
    }
    function installRemoteLot(lot) {
        if (!lot || !lot.key || !featuresByKey.has(lot.key)) return false;
        remoteStatuses[lot.key] = {
            ...lot,
            status: normalizeStatus(lot.status),
            valor: String(lot.valor ?? ""),
            observacao: String(lot.observacao ?? ""),
            atualizado_em: lot.updated_at || lot.atualizado_em || ""
        };
        return true;
    }
    window.SKLApp = {
        setRemoteLots(serverLots, serverTime) {
            const next = {};
            (Array.isArray(serverLots) ? serverLots : []).forEach(lot => {
                if (!lot || !lot.key || !featuresByKey.has(lot.key)) return;
                next[lot.key] = {
                    ...lot,
                    status: normalizeStatus(lot.status),
                    valor: String(lot.valor ?? ""),
                    observacao: String(lot.observacao ?? ""),
                    atualizado_em: lot.updated_at || lot.atualizado_em || ""
                };
            });
            remoteStatuses = next;
            remoteUpdatedAt = serverTime || (new Date).toISOString();
            localStorage.setItem(STORAGE.remoteStatus, JSON.stringify({
                records: remoteStatuses,
                updatedAt: remoteUpdatedAt
            }));
            applyCommercialStyles();
            updateSyncStatusText();
            return Object.keys(remoteStatuses).length;
        },
        setRemoteLot(lot, serverTime) {
            if (!installRemoteLot(lot)) return false;
            remoteUpdatedAt = serverTime || lot.updated_at || (new Date).toISOString();
            localStorage.setItem(STORAGE.remoteStatus, JSON.stringify({
                records: remoteStatuses,
                updatedAt: remoteUpdatedAt
            }));
            applyCommercialStyles();
            updateSyncStatusText();
            return true;
        },
        getSelectedLot() {
            if (!selectedFeature || !selectedKey) return null;
            return {
                lot_key: selectedKey,
                quadra: selectedFeature.properties.quadra,
                lote: selectedFeature.properties.lote,
                area_m2: selectedFeature.properties.area_m2,
                record: {
                    ...commercialRecordFor(selectedKey),
                    ...remoteStatuses[selectedKey] || {}
                }
            };
        },
        refreshStatusText: updateSyncStatusText,
        showToast: showToast,
        showMapa3DButton() {
            elements.mapa3dButton.hidden = false;
        },
        updateMapa3DStatus(loteId, status) {
            if (mapa3dInstance) mapa3dInstance.atualizarStatus(loteId, normalizeStatus(status));
        },
        resetMapa3D() {
            fecharMapa3D();
            mapa3dDados = null;
            elements.mapa3dButton.hidden = true;
        },
        showPaymentInfoButton() {
            elements.paymentInfoButton.hidden = false;
        },
        resetFormasPagamento() {
            fecharFormasPagamento();
            formasPagamentoDados = null;
            elements.paymentInfoButton.hidden = true;
        }
    };
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    // iPad novo se apresenta como Mac ("MacIntel"); a tela de toque é o que o diferencia de um Mac de verdade.
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    // Link aberto dentro do WhatsApp/Instagram/Facebook: esses navegadores embutidos não deixam instalar.
    const isInAppBrowser = /FBAN|FBAV|Instagram|WhatsApp|Line\/|MicroMessenger|Snapchat/i.test(navigator.userAgent);
    function instrucoesInstalar() {
        if (isIOS) {
            return "No <strong>Safari</strong>, toque em <strong>Compartilhar</strong> (o quadrado com a seta para cima) e depois em <strong>Adicionar à Tela de Início</strong>." +
                (isInAppBrowser ? "<br><br>Você abriu o link dentro de outro aplicativo (WhatsApp, Instagram…). Toque em <strong>Abrir no Safari</strong> (ou copie o link e cole no Safari) e repita o passo acima." : "<br><br>Se estiver usando outro navegador, abra este mesmo link no Safari.");
        }
        return "Abra o menu do navegador (⋮) e escolha <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>." +
            (isInAppBrowser ? "<br><br>Você abriu o link dentro de outro aplicativo (WhatsApp, Instagram…). Abra no <strong>Chrome</strong> para conseguir instalar." : "");
    }
    const installButtons = [ elements.install, elements.installAuth ].filter(Boolean);
    function mostrarBotoesInstalar() {
        elements.install.hidden = false;
        if (elements.installBox) elements.installBox.hidden = false;
    }
    if (!isStandalone && !isNativeAndroid) mostrarBotoesInstalar();
    window.addEventListener("beforeinstallprompt", event => {
        event.preventDefault();
        deferredInstallPrompt = event;
        mostrarBotoesInstalar();
    });
    installButtons.forEach(button => button.addEventListener("click", async () => {
        if (deferredInstallPrompt) {
            deferredInstallPrompt.prompt();
            await deferredInstallPrompt.userChoice;
            deferredInstallPrompt = null;
            return;
        }
        elements.installInstructions.innerHTML = instrucoesInstalar();
        elements.installDialog.showModal();
    }));
    window.addEventListener("appinstalled", () => {
        elements.install.hidden = true;
        if (elements.installBox) elements.installBox.hidden = true;
        showToast("Aplicativo instalado.");
    });
    if ("serviceWorker" in navigator && location.protocol.startsWith("http") && !isNativeAndroid) {
        window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
    }
})();
// Botão/gesto "Voltar" no link (navegador ou app instalado pelo link): fecha a janela ou o mapa
// que estiver aberto, em vez de sair do app. No app Android isso já é feito do lado nativo
// (MainActivity), por isso aqui só age quando não há NativeBridge.
(function () {
    if (window.NativeBridge) return;
    const OVERLAYS = [ [ "mapa3dOverlay", "mapa3dCloseButton" ], [ "paymentInfoOverlay", "paymentInfoCloseButton" ] ];
    function algoAberto() {
        if (document.querySelector("dialog[open]")) return true;
        return OVERLAYS.some(([id]) => { const el = document.getElementById(id); return el && !el.hidden; });
    }
    function fecharTopo() {
        const d = document.querySelector("dialog[open]");
        if (d) {
            const b = d.querySelector(".dialog-close");
            if (b) b.click(); else d.close();
            return;
        }
        for (const [id, botao] of OVERLAYS) {
            const el = document.getElementById(id);
            if (el && !el.hidden) { document.getElementById(botao)?.click(); return; }
        }
    }
    let guardado = false;
    function sincronizar() {
        const aberto = algoAberto();
        if (aberto && !guardado) {
            history.pushState({ sklVoltar: 1 }, "");
            guardado = true;
        } else if (!aberto && guardado) {
            guardado = false;
            history.back();
        }
    }
    window.addEventListener("popstate", () => {
        if (!guardado) return;
        guardado = false;
        fecharTopo();
        setTimeout(sincronizar, 80);
    });
    new MutationObserver(() => setTimeout(sincronizar, 0)).observe(document.body, { subtree: true, attributes: true, attributeFilter: [ "open", "hidden" ] });
})();
