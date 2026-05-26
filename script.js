// --- INITIALISIERUNG & SPEICHER-LOGIK ---
let ziele = JSON.parse(localStorage.getItem('tracker_ziele')) || [];
let stats = JSON.parse(localStorage.getItem('tracker_stats')) || {
    heute: { benzin: 0, oel: 0, kosten: 0, verlauf: [] },
    gesamt: { strecke: 0, benzin: 0, oel: 0, kosten: 0 },
    tankInhalt: 5.0,
    letztesDatum: ""
};

// DOM Elemente
const verbrauchInput = document.getElementById('input-verbrauch');
const benzinpreisInput = document.getElementById('input-preis');
const oelpreisInput = document.getElementById('input-oel-preis');
const tankGroesseInput = document.getElementById('input-tank-groesse');

// Event-Listener fürs Speichern neuer Ziele
document.getElementById('btn-ziel-speichern').addEventListener('click', () => {
    const nameInput = document.getElementById('neues-ziel-name');
    const kmInput = document.getElementById('neues-ziel-km');
    
    if(nameInput.value && kmInput.value > 0) {
        ziele.push({ name: nameInput.value, km: parseFloat(kmInput.value) });
        localStorage.setItem('tracker_ziele', JSON.stringify(ziele));
        nameInput.value = '';
        kmInput.value = '';
        renderZiele();
    }
});

// Event-Listener Reset Gesamt
document.getElementById('btn-gesamt-reset').addEventListener('click', () => {
    if(confirm("Möchtest du die Gesamtstatistik wirklich auf 0 zurücksetzen?")) {
        stats.gesamt = { strecke: 0, benzin: 0, oel: 0, kosten: 0 };
        saveAndRefresh();
    }
});

// Tageswechsel prüfen
function checkTageswechsel() {
    const heuteString = new Date().toLocaleDateString('de-DE');
    if (stats.letztesDatum !== heuteString) {
        stats.heute = { benzin: 0, oel: 0, kosten: 0, verlauf: [] };
        stats.letztesDatum = heuteString;
        saveAndRefresh();
    }
}


// Fahrt aus dem heutigen Verlauf löschen (zieht nun auch von Gesamt & Tank ab!)
function loescheVerlaufItem(index) {
    const item = stats.heute.verlauf[index];
    
    // 1. Werte von der Tagesübersicht abziehen
    stats.heute.benzin = Math.max(0, stats.heute.benzin - item.benzin);
    stats.heute.oel = Math.max(0, stats.heute.oel - item.oel);
    stats.heute.kosten = Math.max(0, stats.heute.kosten - item.kosten);

    // 2. Werte von der Gesamtübersicht abziehen
    // Da wir im Verlauf die km nicht direkt als Zahl im Objekt hatten, 
    // rechnen wir sie kurz anhand des Benzinverbrauchs und des Verbrauchs-Inputs zurück.
    const verbrauch100 = parseFloat(verbrauchInput.value) || 3.0;
    // Formel umgestellt: km = (Benzin * 100) / Verbrauch
    const rueckgerechneteKm = (item.benzin * 100) / verbrauch100;

    stats.gesamt.strecke = Math.max(0, stats.gesamt.strecke - rueckgerechneteKm);
    stats.gesamt.benzin = Math.max(0, stats.gesamt.benzin - item.benzin);
    stats.gesamt.oel = Math.max(0, stats.gesamt.oel - item.oel);
    stats.gesamt.kosten = Math.max(0, stats.gesamt.kosten - item.kosten);

    // 3. Tank wieder auffüllen (Sprit zurückgeben)
    const maxTank = parseFloat(tankGroesseInput.value) || 5.0;
    stats.tankInhalt = Math.min(maxTank, stats.tankInhalt + item.benzin);

    // 4. Element aus dem Verlauf-Array löschen
    stats.heute.verlauf.splice(index, 1);
    
    // Speicher und UI aktualisieren
    saveAndRefresh();
}

// Ziel komplett löschen
function loescheZiel(index) {
    if(confirm("Ziel wirklich löschen?")) {
        ziele.splice(index, 1);
        localStorage.setItem('tracker_ziele', JSON.stringify(ziele));
        renderZiele();
    }
}

// ZIELE SORTIEREN
function moveZiel(index, direction) {
    let targetIndex = index + direction;
    if (targetIndex >= 0 && targetIndex < ziele.length) {
        let temp = ziele[index];
        ziele[index] = ziele[targetIndex];
        ziele[targetIndex] = temp;
        localStorage.setItem('tracker_ziele', JSON.stringify(ziele));
        renderZiele();
    }
}

// UI ZEICHNEN (Ziele)
function renderZiele() {
    const container = document.getElementById('fahrten-liste');
    container.innerHTML = '';

    if(ziele.length === 0) {
        container.innerHTML = '<p class="label" style="text-align:center;font-size:0.9rem;">Noch keine Ziele angelegt.</p>';
        return;
    }

    ziele.forEach((ziel, index) => {
        const itemDiv = document.createElement('div');
        itemDiv.className = 'fahrt-item';

        // 1. Haupt-Button (Hinfahrt)
        const btnFahrt = document.createElement('button');
        btnFahrt.className = 'btn-fahrt';
        btnFahrt.innerHTML = `🏁 ${ziel.name} <span style="float:right; opacity:0.6; font-size:0.85rem;">${ziel.km}km</span>`;
        btnFahrt.onclick = () => bucheFahrt(ziel.name, ziel.km, false);

        // 2. NEU: Hin- & Rückfahrt-Button (doppelte km)
        const btnReturn = document.createElement('button');
        btnReturn.className = 'btn-return';
        btnReturn.innerHTML = '🔄';
        btnReturn.title = 'Hin- & Rückfahrt buchen';
        btnReturn.onclick = () => bucheFahrt(ziel.name, ziel.km, true);

        // 3. Sortier-Buttons (Pfeile)
        const btnUp = document.createElement('button');
        btnUp.className = 'btn-sort';
        btnUp.innerText = '↑';
        btnUp.disabled = index === 0;
        btnUp.onclick = () => moveZiel(index, -1);

        const btnDown = document.createElement('button');
        btnDown.className = 'btn-sort';
        btnDown.innerText = '↓';
        btnDown.disabled = index === ziele.length - 1;
        btnDown.onclick = () => moveZiel(index, 1);

        // 4. Löschen-Button
        const btnDel = document.createElement('button');
        btnDel.className = 'btn-delete';
        btnDel.innerText = '×';
        btnDel.onclick = () => loescheZiel(index);

        itemDiv.appendChild(btnFahrt);
        itemDiv.appendChild(btnReturn);
        itemDiv.appendChild(btnUp);
        itemDiv.appendChild(btnDown);
        itemDiv.appendChild(btnDel);
        container.appendChild(itemDiv);
    });
}

// Event-Listener Vollgetankt (Setzt den Haupttank voll, die Reserve ist dann auch voll)
document.getElementById('btn-vollgetankt').addEventListener('click', () => {
    stats.tankInhalt = parseFloat(tankGroesseInput.value) || 5.0;
    saveAndRefresh();
});

// Fahrt buchen (Berücksichtigt die 0,8l Reserve)
function bucheFahrt(name, km, istRueckfahrt = false) {
    checkTageswechsel();
    
    let tatsaechlicheKm = istRueckfahrt ? km * 2 : km;
    let fahrtNameErweiterung = istRueckfahrt ? " (Hin & Rück)" : "";

    const verbrauch100 = parseFloat(verbrauchInput.value) || 3.0;
    const benzinpreis = parseFloat(benzinpreisInput.value) || 1.98;
    const oelpreis = parseFloat(oelpreisInput.value) || 12.00;

    const benzinVerbraucht = (verbrauch100 / 100) * tatsaechlicheKm;
    const oelVerbrauchtMl = benzinVerbraucht * 20; 
    const oelVerbrauchtL = oelVerbrauchtMl / 1000;

    const fahrtKosten = (benzinVerbraucht * benzinpreis) + (oelVerbrauchtL * oelpreis);

    // Update Heute & Gesamt
    stats.heute.benzin += benzinVerbraucht;
    stats.heute.oel += oelVerbrauchtMl;
    stats.heute.kosten += fahrtKosten;
    stats.heute.verlauf.unshift({
        text: `${name}${fahrtNameErweiterung} (${tatsaechlicheKm} km) - ${fahrtKosten.toFixed(2)} €`,
        kosten: fahrtKosten,
        benzin: benzinVerbraucht,
        oel: oelVerbrauchtMl
    });

    stats.gesamt.strecke += tatsaechlicheKm;
    stats.gesamt.benzin += benzinVerbraucht;
    stats.gesamt.oel += oelVerbrauchtMl;
    stats.gesamt.kosten += fahrtKosten;

    // VERBESSERTE TANK-LOGIK (Erlaubt Sinken in den negativen Bereich bis maximal -0.8l)
    stats.tankInhalt = Math.max(-0.8, stats.tankInhalt - benzinVerbraucht);

    saveAndRefresh();
}

// UI ZEICHNEN (Statistiken & Tankanzeige mit Reserve-Modus)
function updateUI() {
    document.getElementById('heute-benzin').innerText = stats.heute.benzin.toFixed(2) + " l";
    document.getElementById('heute-oel').innerText = stats.heute.oel.toFixed(1) + " ml";
    document.getElementById('heute-kosten').innerText = stats.heute.kosten.toFixed(2) + " €";

    const verlaufContainer = document.getElementById('heute-fahrten-verlauf');
    verlaufContainer.innerHTML = '';
    stats.heute.verlauf.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = 'verlauf-item';
        div.innerHTML = `<span>${item.text}</span><button class="btn-verlauf-delete" onclick="loescheVerlaufItem(${index})">×</button>`;
        verlaufContainer.appendChild(div);
    });

    document.getElementById('gesamt-strecke').innerText = stats.gesamt.strecke.toFixed(0) + " km";
    document.getElementById('gesamt-benzin').innerText = stats.gesamt.benzin.toFixed(2) + " l";
    document.getElementById('gesamt-oel').innerText = stats.gesamt.oel.toFixed(1) + " ml";
    document.getElementById('gesamt-kosten').innerText = stats.gesamt.kosten.toFixed(2) + " €";

    // --- NEU: DYNAMISCHE TANKANZEIGE MIT RESERVE ---
    const maxTank = parseFloat(tankGroesseInput.value) || 5.0;
    const tankAnzeigeElement = document.getElementById('tank-aktuell');
    const tankBarFill = document.getElementById('tank-bar-fill');

    if (stats.tankInhalt >= 0) {
        // Normaler Tankmodus
        tankAnzeigeElement.innerText = stats.tankInhalt.toFixed(2) + " l";
        tankAnzeigeElement.style.color = "#3b82f6"; // Blau
        tankBarFill.style.background = "linear-gradient(90deg, #3b82f6, #60a5fa)";
        
        const prozent = (stats.tankInhalt / maxTank) * 100;
        tankBarFill.style.width = Math.min(100, Math.max(0, prozent)) + "%";
    } else {
        // Reservemodus (Inhalt ist unter 0)
        const verbleibendeReserve = 0.8 + stats.tankInhalt; // da tankInhalt negativ ist, zieht es hier ab
        tankAnzeigeElement.innerText = `⚠️ Reserve: ${verbleibendeReserve.toFixed(2)} l`;
        tankAnzeigeElement.style.color = "#f59e0b"; // Warn-Orange
        tankBarFill.style.background = "linear-gradient(90deg, #f59e0b, #fbbf24)"; // Orangefarbener Balken
        
        // Prozentualer Anteil der verbleibenden Reserve (0.8l = 100% Reserve)
        const prozentReserve = (verbleibendeReserve / 0.8) * 100;
        tankBarFill.style.width = Math.min(100, Math.max(0, prozentReserve)) + "%";
    }
}

function saveAndRefresh() {
    localStorage.setItem('tracker_stats', JSON.stringify(stats));
    updateUI();
}

// App-Start
checkTageswechsel();
renderZiele();
updateUI();