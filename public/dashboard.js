// Variables globales
let currentUser = null; // Guarda la información del usuario autenticado
let reportes = [];      // Almacena los reportes cargados para el usuario
let usuarios = [];      // Almacena los usuarios (solo para administradores)

// Inicialización al cargar el DOM
document.addEventListener('DOMContentLoaded', function() {
    verificarAutenticacion();      // Verifica si el usuario está autenticado antes de mostrar el dashboard
    inicializarEventListeners();   // Configura todos los listeners de la interfaz
    configurarModales();           // Prepara el comportamiento de los modales
    llenarSelectAños();            // Llena el select de años para exportar PDF
});

// Verifica si el usuario está autenticado
async function verificarAutenticacion() {
    try {
        const response = await fetch('/api/usuario-actual'); // Consulta al backend por el usuario actual
        if (response.ok) {
            const data = await response.json();
            currentUser = data.usuario; // Guarda el usuario autenticado
            configurarInterfaz();       // Configura la interfaz según el rol
            cargarDashboard();          // Carga las estadísticas iniciales
        } else {
            window.location.href = '/login'; // Si no está autenticado, redirige al login
        }
    } catch (error) {
        console.error('Error al verificar autenticación:', error);
        window.location.href = '/login'; // Si hay error, redirige al login
    }
}

// Configura la interfaz según el rol del usuario
function configurarInterfaz() {
    document.getElementById('userName').textContent = `${currentUser.nombre} ${currentUser.apellidos}`;
    document.getElementById('userRole').textContent = currentUser.rol;
    
    // Muestra el menú de gestión solo a coordinadores y administradores
    if (currentUser.rol === 'coordinador' || currentUser.rol === 'administrador') {
        document.getElementById('gestionMenu').style.display = 'block';
    }
    // Muestra el menú de usuarios solo a administradores
    if (currentUser.rol === 'administrador') {
        document.getElementById('usuariosMenu').style.display = 'block';
    }
}

// Configura los listeners de la interfaz
function inicializarEventListeners() {
    // Navegación del menú lateral
    document.querySelectorAll('.menu-item').forEach(item => {
        item.addEventListener('click', function(e) {
            e.preventDefault();
            const section = this.dataset.section; // Obtiene la sección a mostrar
            mostrarSeccion(section);              // Muestra la sección correspondiente
            
            // Actualiza el menú activo visualmente
            document.querySelectorAll('.menu-item').forEach(i => i.classList.remove('active'));
            this.classList.add('active');
        });
    });

    // Listeners para botones y formularios principales (con ?., no falla si no existen)
    document.getElementById('logoutBtn')?.addEventListener('click', logout);
    document.getElementById('nuevoReporteForm')?.addEventListener('submit', crearReporte);

    // Listeners para filtros de reportes
    document.getElementById('filtroEstado')?.addEventListener('change', filtrarReportes);
    document.getElementById('filtroTipo')?.addEventListener('change', filtrarReportes);
    document.getElementById('gestionFiltroEstado')?.addEventListener('change', filtrarReportesGestion);

    // Listeners para exportar PDF y Excel
    document.getElementById('generarPDFBtn')?.addEventListener('click', mostrarModalPDF);
    document.getElementById('pdfForm')?.addEventListener('submit', generarPDF);
    document.getElementById('generarExcelBtn')?.addEventListener('click', mostrarModalExcel);
    document.getElementById('excelForm')?.addEventListener('submit', generarExcel);

    // Listener para agregar comentarios a reportes
    document.getElementById('nuevoComentarioForm')?.addEventListener('submit', agregarComentario);
}

// Configura el cierre de los modales
function configurarModales() {
    const modales = document.querySelectorAll('.modal');
    modales.forEach(modal => {
        const closeBtn = modal.querySelector('.close');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => modal.style.display = 'none'); // Cierra al hacer click en la X
        }
        modal.addEventListener('click', function(e) {
            if (e.target === modal) {
                modal.style.display = 'none'; // Cierra al hacer click fuera del contenido
            }
        });
    });
}

// Muestra la sección seleccionada y ejecuta la carga correspondiente
function mostrarSeccion(section) {
    // Oculta todas las secciones
    document.querySelectorAll('.content-section').forEach(s => s.classList.remove('active'));
    // Muestra la sección seleccionada
    const sectionElement = document.getElementById(section + 'Section');
    if (sectionElement) {
        sectionElement.classList.add('active');
    } else {
        console.warn(`No se encontró la sección: ${section}Section`);
    }
    
    // Ejecuta la función de carga según la sección
    switch(section) {
        case 'dashboard':
            cargarDashboard();
            break;
        case 'reportes':
            cargarReportes();
            break;
        case 'gestion':
            cargarReportesGestion();
            break;
        case 'usuarios':
            cargarUsuarios();
            break;
    }
}

// Carga las estadísticas del dashboard
async function cargarDashboard() {
    try {
        const response = await fetch('/api/estadisticas'); // Pide estadísticas al backend
        if (response.ok) {
            const stats = await response.json();
            // Actualiza los contadores en la interfaz
            document.getElementById('totalReportes').textContent = stats.total;
            console.log('Estadísticas cargadas:', stats); 
            document.getElementById('reportesPendientes').textContent = stats.pendientes;
            document.getElementById('reportesProceso').textContent = stats.en_proceso;
            document.getElementById('reportesResueltos').textContent = stats.resueltos;
            // Muestra los gráficos simples
            mostrarGraficoTipos(stats.por_tipo);
            mostrarGraficoMeses(stats.por_mes);
        }
    } catch (error) {
        console.error('Error al cargar estadísticas:', error);
        mostrarMensaje('Error al cargar estadísticas', 'error');
    }
}

// Muestra un gráfico de barras simple por tipo de anomalía
function mostrarGraficoTipos(datos) {
    const container = document.getElementById('tipoChart');
    container.innerHTML = '';
    // Calcula el ancho relativo de cada barra según el máximo
    datos.forEach(item => {
        const bar = document.createElement('div');
        bar.style.cssText = `
            background: #3498db;
            height: 20px;
            margin: 10px 0;
            border-radius: 4px;
            position: relative;
            width: ${(item.cantidad / Math.max(...datos.map(d => d.cantidad))) * 100}%;
        `;
        const label = document.createElement('span');
        label.textContent = `${item.tipo_anomalia}: ${item.cantidad}`;
        label.style.cssText = 'position: absolute; left: 10px; color: white; font-size: 12px; line-height: 20px;';
        bar.appendChild(label);
        container.appendChild(bar);
    });
}

// Muestra un gráfico de barras simple por mes
function mostrarGraficoMeses(datos) {
    const container = document.getElementById('mesChart');
    container.innerHTML = '';
    datos.forEach(item => {
        const bar = document.createElement('div');
        bar.style.cssText = `
            background: #27ae60;
            height: 20px;
            margin: 10px 0;
            border-radius: 4px;
            position: relative;
            width: ${(item.cantidad / Math.max(...datos.map(d => d.cantidad))) * 100}%;
        `;
        const label = document.createElement('span');
        label.textContent = `${item.mes}: ${item.cantidad}`;
        label.style.cssText = 'position: absolute; left: 10px; color: white; font-size: 12px; line-height: 20px;';
        bar.appendChild(label);
        container.appendChild(bar);
    });
}

// Carga los reportes del usuario
async function cargarReportes() {
    try {
        const response = await fetch('/api/reportes'); // Pide los reportes al backend
        if (response.ok) {
            reportes = await response.json(); // Guarda los reportes en la variable global
            mostrarReportes(reportes);        // Muestra los reportes en la tabla
        }
    } catch (error) {
        console.error('Error al cargar reportes:', error);
        mostrarMensaje('Error al cargar reportes', 'error');
    }
}

// Muestra los reportes en la tabla principal
function mostrarReportes(datos) {
    const tbody = document.querySelector('#reportesTable tbody');
    tbody.innerHTML = '';
    datos.forEach(reporte => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${reporte.id}</td>
            <td>${reporte.titulo}</td>
            <td>${reporte.tipo_anomalia.replace('_', ' ')}</td>
            <td><span class="estado-${reporte.estado}">${reporte.estado.replace('_', ' ')}</span></td>
            <td>${reporte.ubicacion}</td>
            <td>${new Date(reporte.fecha_creacion).toLocaleDateString()}</td>
            <td>
                <button class="btn btn-outline" onclick="verReporte(${reporte.id})">Ver</button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

// Filtra los reportes según estado y tipo seleccionados
function filtrarReportes() {
    const estado = document.getElementById('filtroEstado').value;
    const tipo = document.getElementById('filtroTipo').value;
    let filtrados = reportes;
    if (estado) {
        filtrados = filtrados.filter(r => r.estado === estado); // Filtra por estado si está seleccionado
    }
    if (tipo) {
        filtrados = filtrados.filter(r => r.tipo_anomalia === tipo); // Filtra por tipo si está seleccionado
    }
    mostrarReportes(filtrados); // Muestra los reportes filtrados
}

// Envía el formulario para crear un nuevo reporte
async function crearReporte(e) {
    e.preventDefault(); // Previene el envío tradicional del formulario
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const reporteText = document.getElementById('reporteText');
    const reporteLoader = document.getElementById('reporteLoader');
    reporteText.style.display = 'none';
    reporteLoader.style.display = 'inline-block';
    submitBtn.disabled = true;
    // Obtiene los datos del formulario como objeto
    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData.entries());
    console.log('Datos enviados:', data); // Útil para depuración
    try {
        const response = await fetch('/api/reportes', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(data) // Envía los datos como JSON al backend
        });
        const result = await response.json();
        console.log('Datos recibidos:', result);
        if (response.ok) {
            mostrarMensaje('Reporte creado exitosamente', 'success');
            e.target.reset(); // Limpia el formulario
            mostrarSeccion('reportes'); // Vuelve a la sección de reportes
        } else {
            mostrarMensaje(result.error, 'error');
        }
    } catch (error) {
        mostrarMensaje('Error al crear reporte', 'error');
    } finally {
        reporteText.style.display = 'inline';
        reporteLoader.style.display = 'none';
        submitBtn.disabled = false;
    }
}

// Muestra el detalle de un reporte en un modal
async function verReporte(id) {
    try {
        const reporte = reportes.find(r => r.id === id); // Busca el reporte por ID
        if (!reporte) return;
        const modal = document.getElementById('reporteModal');
        modal.dataset.reporteId = id; // Guarda el ID en el modal para referencia posterior
        const detalle = document.getElementById('reporteDetalle');
        // Llena el modal con la información del reporte
        detalle.innerHTML = `
            <div class="reporte-info">
                <h4>${reporte.titulo}</h4>
                <p><strong>Tipo:</strong> ${reporte.tipo_anomalia.replace('_', ' ')}</p>
                <p><strong>Estado:</strong> <span class="estado-${reporte.estado}">${reporte.estado.replace('_', ' ')}</span></p>
                <p><strong>Ubicación:</strong> ${reporte.ubicacion}</p>
                <p><strong>Prioridad:</strong> <span class="prioridad-${reporte.prioridad}">${reporte.prioridad}</span></p>
                <p><strong>Reportado por:</strong> ${reporte.nombre} ${reporte.apellidos}</p>
                <p><strong>Fecha:</strong> ${new Date(reporte.fecha_creacion).toLocaleDateString()}</p>
                <p><strong>Descripción:</strong></p>
                <div style="background: #f8f9fa; padding: 1rem; border-radius: 4px; margin-top: 0.5rem;">
                    ${reporte.descripcion}
                </div>
                ${reporte.observaciones ? `
                    <p><strong>Observaciones:</strong></p>
                    <div style="background: #f8f9fa; padding: 1rem; border-radius: 4px; margin-top: 0.5rem;">
                        ${reporte.observaciones}
                    </div>
                ` : ''}
            </div>
        `;
        // Carga los comentarios del reporte
        await cargarComentarios(id);
        modal.style.display = 'block'; // Muestra el modal
    } catch (error) {
        console.error('Error al ver reporte:', error);
        mostrarMensaje('Error al cargar reporte', 'error');
    }
}

// Carga los comentarios de un reporte
async function cargarComentarios(reporteId) {
    try {
        const response = await fetch(`/api/reportes/${reporteId}/comentarios`);
        if (response.ok) {
            const comentarios = await response.json();
            mostrarComentarios(comentarios); // Muestra los comentarios en el modal
        }
    } catch (error) {
        console.error('Error al cargar comentarios:', error);
    }
}

// Muestra los comentarios en el modal de reporte
function mostrarComentarios(comentarios) {
    const container = document.getElementById('comentariosList');
    container.innerHTML = '';
    comentarios.forEach(comentario => {
        const div = document.createElement('div');
        div.className = 'comentario';
        div.innerHTML = `
            <div class="comentario-header">
                <span class="comentario-autor">${comentario.nombre} ${comentario.apellidos}</span>
                <span>${new Date(comentario.fecha_creacion).toLocaleDateString()}</span>
            </div>
            <div>${comentario.comentario}</div>
        `;
        container.appendChild(div);
    });
}

// Envía un nuevo comentario para el reporte abierto en el modal
async function agregarComentario(e) {
    e.preventDefault();
    const comentario = document.getElementById('nuevoComentario').value;
    if (!comentario.trim()) return; // No permite comentarios vacíos
    // Obtiene el ID del reporte desde el modal
    const reporteId = getCurrentReporteId(); // Función auxiliar
    try {
        const response = await fetch(`/api/reportes/${reporteId}/comentarios`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ comentario })
        });
        if (response.ok) {
            document.getElementById('nuevoComentario').value = '';
            await cargarComentarios(reporteId); // Recarga los comentarios
            mostrarMensaje('Comentario agregado', 'success');
        } else {
            mostrarMensaje('Error al agregar comentario', 'error');
        }
    } catch (error) {
        mostrarMensaje('Error al agregar comentario', 'error');
    }
}

// Carga todos los reportes para gestión (coordinadores y administradores)
async function cargarReportesGestion() {
    try {
        const response = await fetch('/api/reportes');
        if (response.ok) {
            const todosReportes = await response.json();
            mostrarReportesGestion(todosReportes); // Muestra los reportes en la tabla de gestión
        }
    } catch (error) {
        console.error('Error al cargar reportes de gestión:', error);
    }
}

// Muestra los reportes en la tabla de gestión
function mostrarReportesGestion(datos) {
    const tbody = document.querySelector('#gestionTable tbody');
    tbody.innerHTML = '';
    datos.forEach(reporte => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${reporte.id}</td>
            <td>${reporte.titulo}</td>
            <td>${reporte.nombre} ${reporte.apellidos}</td>
            <td>${reporte.tipo_anomalia.replace('_', ' ')}</td>
            <td><span class="estado-${reporte.estado}">${reporte.estado.replace('_', ' ')}</span></td>
            <td>${reporte.coordinador_nombre || 'Sin asignar'}</td>
            <td>${new Date(reporte.fecha_creacion).toLocaleDateString()}</td>
            <td>
                <button class="btn btn-outline" onclick="editarReporte(${reporte.id})">Editar</button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

// Filtra los reportes de gestión (puedes implementar lógica de filtrado aquí)
function filtrarReportesGestion() {
    cargarReportesGestion();
}

// Muestra el modal para exportar PDF
function mostrarModalPDF() {
    document.getElementById('pdfModal').style.display = 'block';
}

// Muestra el modal para exportar Excel
function mostrarModalExcel() {
    document.getElementById('excelModal').style.display = 'block';
    llenarSelectAñosExcel();
}

// Llena el select de años para PDF
function llenarSelectAños() {
    const select = document.getElementById('pdfAño');
    select.innerHTML = ''; // Limpia opciones previas
    const currentYear = new Date().getFullYear();
    for (let year = currentYear; year >= currentYear - 5; year--) {
        const option = document.createElement('option');
        option.value = year;
        option.textContent = year;
        select.appendChild(option);
    }
}

// Llena el select de años para Excel
function llenarSelectAñosExcel() {
    const select = document.getElementById('excelAño');
    select.innerHTML = '';
    const currentYear = new Date().getFullYear();
    for (let year = currentYear; year >= currentYear - 5; year--) {
        const option = document.createElement('option');
        option.value = year;
        option.textContent = year;
        select.appendChild(option);
    }
}

// Genera y descarga el PDF de reportes
async function generarPDF(e) {
    e.preventDefault();
    const mes = document.getElementById('pdfMes').value;
    const año = document.getElementById('pdfAño').value;
    try {
        const response = await fetch(`/api/reportes/pdf?mes=${mes}&año=${año}`);
        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `reportes-${año}-${mes}.pdf`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
            document.getElementById('pdfModal').style.display = 'none';
            mostrarMensaje('PDF generado exitosamente', 'success');
        } else {
            mostrarMensaje('Error al generar PDF', 'error');
        }
    } catch (error) {
        mostrarMensaje('Error al generar PDF', 'error');
    }
}

// Genera y descarga el Excel de reportes
async function generarExcel(e) {
    e.preventDefault();
    const mes = document.getElementById('excelMes').value;
    const año = document.getElementById('excelAño').value;
    try {
        const response = await fetch(`/api/reportes/excel?mes=${mes}&año=${año}`);
        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `reportes-${año}-${mes}.xlsx`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
            document.getElementById('excelModal').style.display = 'none';
            mostrarMensaje('Excel generado exitosamente', 'success');
        } else {
            mostrarMensaje('Error al generar Excel', 'error');
        }
    } catch (error) {
        mostrarMensaje('Error al generar Excel', 'error');
    }
}

// Cierra la sesión del usuario
async function logout() {
    try {
        await fetch('/api/logout', { method: 'POST' }); // Llama al backend para cerrar sesión
        window.location.href = '/login'; // Redirige al login
    } catch (error) {
        console.error('Error al cerrar sesión:', error);
        window.location.href = '/login';
    }
}

// Muestra mensajes de éxito o error en la interfaz
function mostrarMensaje(mensaje, tipo) {
    const messageElement = document.getElementById(tipo + 'Message');
    messageElement.textContent = mensaje;
    messageElement.style.display = 'block';
    setTimeout(() => {
        messageElement.style.display = 'none';
    }, 5000); // Oculta el mensaje después de 5 segundos
}

// Función auxiliar: obtiene el ID del reporte abierto en el modal
function getCurrentReporteId() {
    const modal = document.getElementById('reporteModal');
    return modal.dataset.reporteId || null;
}

// Función auxiliar: inicia la edición de un reporte (debes implementar la lógica)
function editarReporte(id) {
    console.log('Editar reporte:', id);
}

// Función auxiliar: carga los usuarios para administradores (debes implementar la lógica)
function cargarUsuarios() {
    console.log('Cargar usuarios');
}