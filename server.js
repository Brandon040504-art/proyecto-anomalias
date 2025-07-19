const express = require('express'); // Importa el framework Express para crear el servidor web
const bcrypt = require('bcryptjs'); // Para encriptar contraseñas de usuarios
const session = require('express-session'); // Manejo de sesiones de usuario
const path = require('path'); // Utilidades para rutas de archivos
const fs = require('fs'); // Sistema de archivos, útil para leer/escribir archivos si es necesario
const sqlite3 = require('sqlite3').verbose(); // Base de datos SQLite para almacenamiento local
const nodemailer = require('nodemailer'); // Envío de correos electrónicos (no usado en este fragmento)
const uuid = require('uuid'); // Generación de identificadores únicos (no usado en este fragmento)
const pdf = require('html-pdf'); // Generación de archivos PDF a partir de HTML

const app = express(); // Crea una instancia de la aplicación Express
const PORT = process.env.PORT || 3000; // Puerto en el que se ejecutará el servidor

// Middleware
app.use(express.json()); // Permite recibir datos en formato JSON en las peticiones
app.use(express.urlencoded({ extended: true })); // Permite recibir datos codificados en URL (formularios)
app.use(express.static('public')); // Sirve archivos estáticos desde la carpeta 'public'

// Configuración de sesiones
app.use(session({
    secret: 'sistema-reportes-academica-informatica-2025', // Clave secreta para firmar la sesión
    resave: false, // No guarda la sesión si no hubo cambios
    saveUninitialized: false, // No guarda sesiones vacías
    cookie: { 
        secure: false, // No requiere HTTPS (debe ser true en producción con HTTPS)
        maxAge: 24 * 60 * 60 * 1000 // 24 horas de duración de la sesión
    }
}));

// Inicializar base de datos
const db = new sqlite3.Database('./database.db'); // Abre o crea la base de datos SQLite

// Crear tablas si no existen
db.serialize(() => {
    // Tabla de usuarios
    db.run(`CREATE TABLE IF NOT EXISTS usuarios (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        apellidos TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        telefono TEXT,
        departamento TEXT,
        password TEXT NOT NULL,
        rol TEXT DEFAULT 'usuario' CHECK(rol IN ('administrador', 'coordinador', 'usuario')),
        activo INTEGER DEFAULT 1,
        token_recuperacion TEXT,
        fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Tabla de reportes
    db.run(`CREATE TABLE IF NOT EXISTS reportes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        titulo TEXT NOT NULL,
        descripcion TEXT NOT NULL,
        tipo_anomalia TEXT NOT NULL CHECK(tipo_anomalia IN ('equipo_computo', 'internet', 'infraestructura', 'iluminacion', 'otro')),
        ubicacion TEXT NOT NULL,
        estado TEXT DEFAULT 'registrada' CHECK(estado IN ('registrada', 'en_proceso', 'resuelta')),
        prioridad TEXT DEFAULT 'media' CHECK(prioridad IN ('baja', 'media', 'alta', 'critica')),
        usuario_id INTEGER NOT NULL,
        coordinador_asignado INTEGER,
        observaciones TEXT,
        fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
        fecha_actualizacion DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (usuario_id) REFERENCES usuarios (id),
        FOREIGN KEY (coordinador_asignado) REFERENCES usuarios (id)
    )`);

    // Tabla de comentarios del reporte
    db.run(`CREATE TABLE IF NOT EXISTS comentarios_reporte (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reporte_id INTEGER NOT NULL,
        usuario_id INTEGER NOT NULL,
        comentario TEXT NOT NULL,
        fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (reporte_id) REFERENCES reportes (id),
        FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
    )`);

    // Crear usuario administrador por defecto si no existe
    db.get("SELECT COUNT(*) as count FROM usuarios WHERE rol = 'administrador'", (err, row) => {
        if (row.count === 0) {
            const hashedPassword = bcrypt.hashSync('admin123', 10); // Encripta la contraseña por defecto
            db.run(`INSERT INTO usuarios (nombre, apellidos, email, password, rol, departamento) 
                    VALUES (?, ?, ?, ?, ?, ?)`, 
                    ['Administrador', 'Sistema', 'admin@informatica.edu', hashedPassword, 'administrador', 'Informática']);
        }
    });
});

// Middleware de autenticación
function requireAuth(req, res, next) {
    if (req.session.usuario) { // Verifica si el usuario está autenticado
        next();
    } else {
        res.status(401).json({ error: 'No autorizado' }); // Si no, retorna error de autorización
    }
}

function requireRole(roles) {
    return (req, res, next) => {
        if (req.session.usuario && roles.includes(req.session.usuario.rol)) { // Verifica si el usuario tiene el rol requerido
            next();
        } else {
            res.status(403).json({ error: 'Acceso denegado' }); // Si no, retorna error de acceso denegado
        }
    };
}

// Rutas de autenticación
app.post('/api/registro', async (req, res) => {
    try {
        const { nombre, apellidos, email, telefono, departamento, password, confirmarPassword } = req.body;

        // Validaciones
        if (!nombre || !apellidos || !email || !password) {
            return res.status(400).json({ error: 'Todos los campos obligatorios deben ser completados' });
        }

        if (password !== confirmarPassword) {
            return res.status(400).json({ error: 'Las contraseñas no coinciden' });
        }

        if (password.length < 6) {
            return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
        }

        // Verificar si el email ya existe
        db.get("SELECT id FROM usuarios WHERE email = ?", [email], async (err, row) => {
            if (err) {
                return res.status(500).json({ error: 'Error del servidor' });
            }

            if (row) {
                return res.status(400).json({ error: 'El email ya está registrado' });
            }

            // Crear usuario
            const hashedPassword = await bcrypt.hash(password, 10); // Encripta la contraseña antes de guardar
            db.run(`INSERT INTO usuarios (nombre, apellidos, email, telefono, departamento, password) 
                    VALUES (?, ?, ?, ?, ?, ?)`,
                    [nombre, apellidos, email, telefono, departamento, hashedPassword],
                    function(err) {
                        if (err) {
                            return res.status(500).json({ error: 'Error al crear usuario' });
                        }
                        res.json({ message: 'Usuario registrado exitosamente' });
                    });
        });
    } catch (error) {
        res.status(500).json({ error: 'Error del servidor' });
    }
});

app.post('/api/login', (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ error: 'Email y contraseña son requeridos' });
    }

    db.get("SELECT * FROM usuarios WHERE email = ? AND activo = 1", [email], async (err, user) => {
        if (err) {
            return res.status(500).json({ error: 'Error del servidor' });
        }

        if (!user) {
            return res.status(401).json({ error: 'Credenciales inválidas' });
        }

        const validPassword = await bcrypt.compare(password, user.password); // Compara la contraseña ingresada con la almacenada
        if (!validPassword) {
            return res.status(401).json({ error: 'Credenciales inválidas' });
        }

        req.session.usuario = { // Guarda los datos del usuario en la sesión
            id: user.id,
            nombre: user.nombre,
            apellidos: user.apellidos,
            email: user.email,
            rol: user.rol,
            departamento: user.departamento
        };

        res.json({ 
            message: 'Login exitoso',
            usuario: req.session.usuario
        });
    });
});

app.post('/api/logout', (req, res) => {
    req.session.destroy((err) => { // Elimina la sesión del usuario
        if (err) {
            return res.status(500).json({ error: 'Error al cerrar sesión' });
        }
        res.json({ message: 'Sesión cerrada exitosamente' });
    });
});

// Ruta para obtener usuario actual
app.get('/api/usuario-actual', (req, res) => {
    if (req.session.usuario) {
        res.json({ usuario: req.session.usuario }); // Devuelve los datos del usuario autenticado
    } else {
        res.status(401).json({ error: 'No autenticado' });
    }
});

// Rutas de reportes
app.get('/api/reportes', requireAuth, (req, res) => {
    const { estado, tipo, mes, año } = req.query;
    let query = `SELECT r.*, u.nombre, u.apellidos, u.email, u.departamento as usuario_departamento,
                 c.nombre as coordinador_nombre, c.apellidos as coordinador_apellidos
                 FROM reportes r 
                 LEFT JOIN usuarios u ON r.usuario_id = u.id
                 LEFT JOIN usuarios c ON r.coordinador_asignado = c.id`;
    
    const conditions = [];
    const params = [];

    if (req.session.usuario.rol === 'usuario') {
        conditions.push('r.usuario_id = ?'); // Solo muestra los reportes del usuario autenticado si es rol usuario
        params.push(req.session.usuario.id);
    }

    if (estado) {
        conditions.push('r.estado = ?'); // Filtra por estado si se especifica
        params.push(estado);
    }

    if (tipo) {
        conditions.push('r.tipo_anomalia = ?'); // Filtra por tipo de anomalía si se especifica
        params.push(tipo);
    }

    if (mes && año) {
        conditions.push('strftime("%Y-%m", r.fecha_creacion) = ?'); // Filtra por mes y año
        params.push(`${año}-${mes.padStart(2, '0')}`);
    }

    if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND '); // Agrega condiciones al query si existen
    }

    query += ' ORDER BY r.fecha_creacion DESC'; // Ordena los reportes por fecha de creación descendente

    db.all(query, params, (err, rows) => {
        if (err) {
            return res.status(500).json({ error: 'Error al obtener reportes' });
        }
        res.json(rows); // Devuelve los reportes encontrados
    });
});

app.post('/api/reportes', requireAuth, (req, res) => {
    const { titulo, descripcion, tipo_anomalia, ubicacion, prioridad } = req.body;

    if (!titulo || !descripcion || !tipo_anomalia || !ubicacion) {
        return res.status(400).json({ error: 'Todos los campos obligatorios deben ser completados' });
    }

    db.run(`INSERT INTO reportes (titulo, descripcion, tipo_anomalia, ubicacion, prioridad, usuario_id) 
            VALUES (?, ?, ?, ?, ?, ?)`,
            [titulo, descripcion, tipo_anomalia, ubicacion, prioridad || 'media', req.session.usuario.id],
            function(err) {
                if (err) {
                    return res.status(500).json({ error: 'Error al crear reporte' });
                }
                res.json({ message: 'Reporte creado exitosamente', id: this.lastID }); // Devuelve el ID del nuevo reporte
            });
});

app.put('/api/reportes/:id', requireAuth, (req, res) => {
    const { id } = req.params;
    const { estado, coordinador_asignado, observaciones } = req.body;

    // Solo coordinadores y administradores pueden actualizar reportes
    if (!['coordinador', 'administrador'].includes(req.session.usuario.rol)) {
        return res.status(403).json({ error: 'No tiene permisos para actualizar reportes' });
    }

    db.run(`UPDATE reportes SET estado = ?, coordinador_asignado = ?, observaciones = ?, fecha_actualizacion = CURRENT_TIMESTAMP 
            WHERE id = ?`,
            [estado, coordinador_asignado, observaciones, id],
            function(err) {
                if (err) {
                    return res.status(500).json({ error: 'Error al actualizar reporte' });
                }
                res.json({ message: 'Reporte actualizado exitosamente' });
            });
});

// Rutas de comentarios
app.get('/api/reportes/:id/comentarios', requireAuth, (req, res) => {
    const { id } = req.params;

    db.all(`SELECT c.*, u.nombre, u.apellidos 
            FROM comentarios_reporte c
            LEFT JOIN usuarios u ON c.usuario_id = u.id
            WHERE c.reporte_id = ?
            ORDER BY c.fecha_creacion ASC`, [id], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: 'Error al obtener comentarios' });
        }
        res.json(rows); // Devuelve los comentarios del reporte
    });
});

app.post('/api/reportes/:id/comentarios', requireAuth, (req, res) => {
    const { id } = req.params;
    const { comentario } = req.body;

    if (!comentario) {
        return res.status(400).json({ error: 'El comentario es requerido' });
    }

    db.run(`INSERT INTO comentarios_reporte (reporte_id, usuario_id, comentario) 
            VALUES (?, ?, ?)`,
            [id, req.session.usuario.id, comentario],
            function(err) {
                if (err) {
                    return res.status(500).json({ error: 'Error al agregar comentario' });
                }
                res.json({ message: 'Comentario agregado exitosamente' });
            });
});

// Ruta para obtener usuarios (coordinadores)
app.get('/api/usuarios', requireRole(['coordinador', 'administrador']), (req, res) => {
    const { rol } = req.query;
    let query = "SELECT id, nombre, apellidos, email, rol, departamento FROM usuarios WHERE activo = 1";
    const params = [];

    if (rol) {
        query += " AND rol = ?"; // Permite filtrar por rol si se especifica
        params.push(rol);
    }

    db.all(query, params, (err, rows) => {
        if (err) {
            return res.status(500).json({ error: 'Error al obtener usuarios' });
        }
        res.json(rows); // Devuelve la lista de usuarios encontrados
    });
});

// Ruta para estadísticas del dashboard
app.get('/api/estadisticas', requireAuth, (req, res) => {
    const queries = [
        "SELECT COUNT(*) as total FROM reportes",
        "SELECT COUNT(*) as pendientes FROM reportes WHERE estado = 'registrada'",
        "SELECT COUNT(*) as en_proceso FROM reportes WHERE estado = 'en_proceso'",
        "SELECT COUNT(*) as resueltos FROM reportes WHERE estado = 'resuelta'",
        "SELECT tipo_anomalia, COUNT(*) as cantidad FROM reportes GROUP BY tipo_anomalia",
        "SELECT strftime('%Y-%m', fecha_creacion) as mes, COUNT(*) as cantidad FROM reportes WHERE fecha_creacion >= date('now', '-12 months') GROUP BY mes ORDER BY mes"
    ];

    Promise.all(queries.map(query => new Promise((resolve, reject) => {
        db.all(query, (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
        });
    })))
    .then(results => {
        res.json({
            total: results[0][0].total, // Total de reportes
            pendientes: results[1][0].pendientes, // Total de reportes pendientes
            en_proceso: results[2][0].en_proceso, // Total de reportes en proceso
            resueltos: results[3][0].resueltos, // Total de reportes resueltos
            por_tipo: results[4], // Reportes agrupados por tipo de anomalía
            por_mes: results[5] // Reportes agrupados por mes
        });
    })
    .catch(err => {
        res.status(500).json({ error: 'Error al obtener estadísticas' });
    });
});

// Ruta para generar PDF
app.get('/api/reportes/pdf', requireRole(['coordinador', 'administrador']), (req, res) => {
    const { mes, año } = req.query;
    
    if (!mes || !año) {
        return res.status(400).json({ error: 'Mes y año son requeridos' });
    }

    const query = `SELECT r.*, u.nombre, u.apellidos, u.email, u.departamento as usuario_departamento,
                   c.nombre as coordinador_nombre, c.apellidos as coordinador_apellidos
                   FROM reportes r 
                   LEFT JOIN usuarios u ON r.usuario_id = u.id
                   LEFT JOIN usuarios c ON r.coordinador_asignado = c.id
                   WHERE strftime("%Y-%m", r.fecha_creacion) = ?
                   ORDER BY r.fecha_creacion DESC`;

    db.all(query, [`${año}-${mes.padStart(2, '0')}`], (err, reportes) => {
        if (err) {
            return res.status(500).json({ error: 'Error al obtener reportes' });
        }

        const html = generatePDFHTML(reportes, mes, año); // Genera el HTML para el PDF
        
        pdf.create(html, { format: 'A4' }).toBuffer((err, buffer) => { // Convierte el HTML a PDF
            if (err) {
                return res.status(500).json({ error: 'Error al generar PDF' });
            }

            res.setHeader('Content-Type', 'application/pdf'); // Indica que la respuesta es un PDF
            res.setHeader('Content-Disposition', `attachment; filename=reportes-${año}-${mes}.pdf`); // Descarga el archivo
            res.send(buffer); // Envía el PDF generado
        });
    });
});

function generatePDFHTML(reportes, mes, año) {
    const meses = ['', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
                   'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    
    let html = `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            .header { text-align: center; margin-bottom: 30px; }
            .table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            .table th, .table td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            .table th { background-color: #f2f2f2; }
            .estado-registrada { color: #dc3545; }
            .estado-en_proceso { color: #ffc107; }
            .estado-resuelta { color: #28a745; }
        </style>
    </head>
    <body>
        <div class="header">
            <h1>Reporte de Anomalías</h1>
            <h2>División Académica de Informática</h2>
            <h3>${meses[parseInt(mes)]} ${año}</h3>
            <p>Fecha de generación: ${new Date().toLocaleDateString()}</p>
        </div>
        
        <h3>Resumen</h3>
        <p>Total de reportes: ${reportes.length}</p>
        <p>Registradas: ${reportes.filter(r => r.estado === 'registrada').length}</p>
        <p>En proceso: ${reportes.filter(r => r.estado === 'en_proceso').length}</p>
        <p>Resueltas: ${reportes.filter(r => r.estado === 'resuelta').length}</p>
        
        <table class="table">
            <thead>
                <tr>
                    <th>ID</th>
                    <th>Título</th>
                    <th>Tipo</th>
                    <th>Ubicación</th>
                    <th>Estado</th>
                    <th>Reportado por</th>
                    <th>Fecha</th>
                </tr>
            </thead>
            <tbody>`;

    reportes.forEach(reporte => {
        html += `
                <tr>
                    <td>${reporte.id}</td>
                    <td>${reporte.titulo}</td>
                    <td>${reporte.tipo_anomalia.replace('_', ' ')}</td>
                    <td>${reporte.ubicacion}</td>
                    <td class="estado-${reporte.estado}">${reporte.estado.replace('_', ' ')}</td>
                    <td>${reporte.nombre} ${reporte.apellidos}</td>
                    <td>${new Date(reporte.fecha_creacion).toLocaleDateString()}</td>
                </tr>`;
    });

    html += `
            </tbody>
        </table>
    </body>
    </html>`;

    return html; // Devuelve el HTML generado para el PDF
}

// Rutas para servir páginas HTML
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html')); // Sirve la página principal
});

app.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'login.html')); // Sirve la página de login
});

app.get('/registro', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'registro.html')); // Sirve la página de registro
});

app.get('/dashboard', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'dashboard.html')); // Sirve la página del dashboard
});

app.listen(PORT, () => {
    console.log(`Servidor ejecutándose en http://localhost:${PORT}`); // Inicia el servidor en el puerto especificado
});