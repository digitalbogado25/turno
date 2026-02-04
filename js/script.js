const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzJx8_xwE66-EbsbQST-d_troFAkriGEKwewpGncF7Hn3P65c4mNIxBQCft0HNx-0UVGg/exec"; 
let selection = { specialty: '', date: '', time: '', name: '', dni: '' };
let allAppointments = [];

function showView(viewId) {
    document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
    const target = document.getElementById(`view-${viewId}`);
    if (target) target.classList.remove('hidden');
}

// 1. CARGA INICIAL: Fundamental para que el conteo funcione
async function loadServerData() {
    try {
        const response = await fetch(`${SCRIPT_URL}?action=getAll`);
        allAppointments = await response.json();
    } catch (e) {
        console.error("Error de conexión");
        allAppointments = [];
    }
}

async function selectSpecialty(spec) {
    selection.specialty = spec;
    document.getElementById('display-specialty').textContent = spec;
    await loadServerData(); // Cargamos antes de mostrar fechas
    renderDates();
    showView('select-date');
}

function renderDates() {
    const container = document.getElementById('dates-container');
    container.innerHTML = '';
    let today = new Date();
    let daysAdded = 0;
    let current = new Date(today);

    while (daysAdded < 10) {
        current.setDate(current.getDate() + 1);
        if (current.getDay() !== 0 && current.getDay() !== 6) { 
            const dateStr = current.toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '');
            
            const count = allAppointments.filter(a => 
                a.date.toString().toLowerCase().includes(dateStr.toLowerCase()) && 
                a.specialty === selection.specialty
            ).length;
            
            const available = 10 - count;

            const btn = document.createElement('div');
            btn.className = `date-card shadow-md ${available <= 0 ? 'full opacity-50' : 'hover:bg-teal-50'}`;
            btn.innerHTML = `
                <p class="font-bold">${dateStr}</p>
                <p class="text-xs ${available <= 0 ? 'text-red-600' : 'text-teal-600'} font-medium">
                    ${available <= 0 ? 'Cupo Lleno' : available + ' disponibles'}
                </p>`;
            
            if (available > 0) btn.onclick = () => selectDate(dateStr);
            container.appendChild(btn);
            daysAdded++;
        }
    }
}

function selectDate(date) {
    selection.date = date;
    document.getElementById('display-date-info').textContent = `${selection.specialty} - ${date}`;
    renderTimes(); 
    showView('select-time');
}

function renderTimes() {
    const container = document.getElementById('times-container');
    container.innerHTML = '';
    const hours = ['8:00', '8:30', '9:00', '9:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30'];
    
    hours.forEach(h => {
        const isOccupied = allAppointments.some(a => 
            a.date.toString().toLowerCase().includes(selection.date.toLowerCase()) && 
            (a.time.toString().includes(h) || a.time.toString().includes(h.replace(/^0/, ''))) &&
            a.specialty === selection.specialty
        );

        const btn = document.createElement('div');
        btn.className = `time-card shadow-sm border ${isOccupied ? 'occupied bg-gray-100' : 'hover:bg-teal-50 cursor-pointer'}`;
        btn.innerHTML = `
            <p class="font-bold">${h}</p>
            <p class="text-[10px] uppercase font-bold ${isOccupied ? 'text-red-400' : 'text-teal-600'}">
                ${isOccupied ? 'Ocupado' : 'Disponible'}
            </p>`;
        
        if (!isOccupied) btn.onclick = () => selectTime(h);
        container.appendChild(btn);
    });
}

function selectTime(time) {
    selection.time = time;
    document.getElementById('summary-spec').textContent = selection.specialty;
    document.getElementById('summary-date').textContent = selection.date;
    document.getElementById('summary-time').textContent = selection.time;
    showView('confirm-form');
}

// --- FUNCIÓN ACTUALIZADA PARA INCLUIR HISTORIA CLÍNICA ---
async function finalizeAppointment() {
    const name = document.getElementById('input-name').value.trim();
    const dni = document.getElementById('input-dni').value.trim();
    const phone = document.getElementById('input-phone').value;

    // CAPTURA DE RADIO BUTTON (SI/NO)
    const hcElement = document.querySelector('input[name="hc"]:checked');
    const hcValue = hcElement ? hcElement.value : "NO ESPECIFICA";

    if (!name || !dni) return alert("Por favor, complete Nombre y DNI");

    const isDuplicate = allAppointments.some(a => 
        a.dni.toString() === dni.toString() && 
        a.date.toString().toLowerCase().includes(selection.date.toLowerCase()) && 
        a.specialty === selection.specialty
    );

    if (isDuplicate) {
        alert("Ya tienes un turno para este día y especialidad.");
        return;
    }

    // Agregamos 'hc' al paquete de datos que viaja al Excel
    const fullData = { ...selection, name, dni, phone, hc: hcValue };

    try {
        fetch(SCRIPT_URL, { method: 'POST', mode: 'no-cors', body: JSON.stringify(fullData) });
        
        document.getElementById('final-name').textContent = name;
        document.getElementById('final-dni').textContent = dni;
        document.getElementById('final-spec').textContent = selection.specialty;
        document.getElementById('final-date').textContent = selection.date;
        document.getElementById('final-time').textContent = selection.time;
        showView('success');
    } catch (e) {
        alert("Error al guardar.");
    }
}

async function searchAppointmentsByDNI() {
    const dni = document.getElementById('search-dni').value;
    const container = document.getElementById('search-results');
    if (!dni) return alert("Ingresá un DNI");

    container.innerHTML = '<p class="text-center text-white">Buscando...</p>';

    try {
        const response = await fetch(`${SCRIPT_URL}?dni=${dni}`);
        const results = await response.json();

        container.innerHTML = '';
        if (results.length === 0) {
            container.innerHTML = '<p class="text-center text-white">No hay turnos.</p>';
            return;
        }

        results.forEach(app => {
            let fechaLimpia = app.date;
            if(fechaLimpia.includes('T')) {
                fechaLimpia = new Date(fechaLimpia).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '');
            }

            const card = document.createElement('div');
            card.className = "bg-white rounded-xl p-4 shadow-md text-gray-800 mb-3 border-l-4 border-teal-500";
            card.innerHTML = `
                <div class="flex justify-between items-center">
                    <span class="bg-teal-100 text-teal-700 text-[10px] font-bold px-2 py-1 rounded">${app.specialty}</span>
                    <span class="text-[10px] font-bold text-orange-500 uppercase">${app.asistio || 'PENDIENTE'}</span>
                </div>
                <h4 class="text-lg font-bold mt-2 uppercase">${fechaLimpia}</h4>
                <p class="text-teal-600 font-extrabold text-xl">${app.time} hs</p>
                <p class="text-xs text-gray-400 mt-2">PACIENTE: ${app.name}</p>
                <p class="text-[10px] text-gray-500 italic">H. Clínica: ${app.hc || 'N/A'}</p>
            `;
            container.appendChild(card);
        });
    } catch (e) {
        container.innerHTML = '<p class="text-center text-red-200">Error al consultar.</p>';
    }
}