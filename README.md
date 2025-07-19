# Sistema de Reportes de Anomalías - División Académica de Informática

## Descripción
Sistema web para la gestión de reportes de anomalías en equipos de cómputo e instalaciones de la División Académica de Informática. Permite a los usuarios reportar problemas, hacer seguimiento del estado de resolución y generar reportes estadísticos.

## Características Principales
- ✅ Sistema de autenticación completo (registro, login, logout)
- ✅ Gestión de usuarios con diferentes roles (administrador, coordinador, usuario)
- ✅ Creación y seguimiento de reportes de anomalías
- ✅ Estados de reportes (registrada, en proceso, resuelta)
- ✅ Sistema de comentarios en reportes
- ✅ Dashboard con estadísticas en tiempo real
- ✅ Generación de reportes PDF mensuales
- ✅ Interface responsive y moderna
- ✅ Operaciones AJAX sin recarga de página
- ✅ Base de datos SQLite integrada

## Requisitos del Sistema
- Node.js (versión 14 o superior)
- NPM (incluido con Node.js)
- Navegador web moderno (Chrome, Firefox, Safari, Edge)

## Instalación

### 1. Verificar Node.js
Primero verifica que tienes Node.js instalado:
```bash
node --version
npm --version
```

Si no tienes Node.js instalado, descárgalo desde: https://nodejs.org/

### 2. Descargar el Proyecto
Descarga todos los archivos del proyecto en una carpeta local.

### 3. Instalar Dependencias
Abre una terminal en la carpeta del proyecto y ejecuta:
```bash
npm install
```

### 4. Iniciar el Servidor
Para iniciar la aplicación ejecuta:
```bash
node server.js
```

El servidor se iniciará en el puerto 3000. Verás el mensaje:
```
Servidor ejecutándose en http://localhost:3000
```

### 5. Acceder a la Aplicación
Abre tu navegador web y ve a:
```
http://localhost:3000
```

## Credenciales de Acceso

### Usuario Administrador (Creado Automáticamente)
- **Email:** admin@informatica.edu
- **Contraseña:** admin123
- **Rol:** Administrador
- **Permisos:** Acceso completo al sistema, gestión de usuarios, reportes y estadísticas

### Crear Usuarios Adicionales
Puedes crear nuevos usuarios desde la página de registro:
1. Ve a http://localhost:3000/registro
2. Completa el formulario con los datos requeridos
3. Los nuevos usuarios tendrán rol "usuario" por defecto
4. El administrador puede cambiar roles desde el panel de gestión

## Estructura de Roles

### 👤 Usuario Final
- Crear reportes de anomalías
- Ver sus propios reportes
- Agregar comentarios a sus reportes
- Ver dashboard con estadísticas personales

### 👥 Coordinador
- Todas las funciones de usuario final
- Ver todos los reportes del sistema
- Asignar reportes a coordinadores
- Cambiar estados de reportes (registrada → en proceso → resuelta)
- Generar reportes PDF mensuales
- Agregar observaciones a reportes

### 🔧 Administrador
- Todas las funciones de coordinador
- Gestión completa de usuarios
- Cambiar roles de usuarios
- Activar/desactivar cuentas
- Acceso a estadísticas globales del sistema
- Configuración del sistema

## Tipos de Anomalías Soportadas
- 🖥️ **Equipo de Cómputo:** Fallas en computadoras, hardware, periféricos
- 🌐 **Internet:** Problemas de conectividad, red, wifi
- 🏢 **Infraestructura:** Instalaciones físicas, mobiliario, puertas, ventanas
- 💡 **Iluminación:** Problemas eléctricos, lámparas, alumbrado
- ❓ **Otro:** Cualquier otra anomalía no clasificada

## Estados de Reportes
- 📝 **Registrada:** Reporte recién creado, pendiente de atención
- 🔄 **En Proceso:** Reporte asignado y en proceso de resolución
- ✅ **Resuelta:** Anomalía solucionada completamente

## Funcionalidades Principales

### Para Usuarios Finales
1. **Crear Reporte:**
   - Título descriptivo
   - Tipo de anomalía
   - Ubicación específica
   - Descripción detallada
   - Nivel de prioridad

2. **Seguimiento:**
   - Ver estado actual del reporte
   - Leer comentarios y observaciones
   - Agregar comentarios adicionales

### Para Coordinadores
1. **Gestión de Reportes:**
   - Asignar reportes a coordinadores
   - Cambiar estados de reportes
   - Agregar observaciones técnicas
   - Filtrar por estado, tipo, fecha

2. **Reportes PDF:**
   - Seleccionar mes y año
   - Generar reporte completo en PDF
   - Incluye estadísticas y detalles

### Para Administradores
1. **Gestión de Usuarios:**
   - Ver lista completa de usuarios
   - Cambiar roles y permisos
   - Activar/desactivar cuentas
   - Crear usuarios coordinadores

2. **Estadísticas Globales:**
   - Dashboard con métricas del sistema
   - Gráficos por tipo de anomalía
   - Tendencias mensuales
   - Reportes de productividad

## Archivos de Configuración

### Base de Datos
- **Archivo:** `database.db` (SQLite)
- **Ubicación:** Raíz del proyecto
- **Creación:** Automática al iniciar el servidor
- **Tablas:** usuarios, reportes, comentarios_reporte

### Sesiones
- **Configuración:** En memoria del servidor
- **Duración:** 24 horas
- **Seguridad:** Cookie segura con secret key

## Solución de Problemas

### Error: Puerto en Uso
Si el puerto 3000 está ocupado, puedes cambiarlo:
```bash
PORT=3001 node server.js
```

### Error: Dependencias Faltantes
Reinstala las dependencias:
```bash
rm -rf node_modules
npm install
```

### Error: Base de Datos
Si hay problemas con la base de datos, elimina el archivo y reinicia:
```bash
rm database.db
node server.js
```

### Error: Permisos
En sistemas Unix/Linux, asegúrate de tener permisos de escritura:
```bash
chmod 755 .
chmod 644 *.js *.json
```

## Desarrollo y Personalización

### Estructura del Proyecto
```
proyecto/
├── server.js              # Servidor principal Node.js
├── package.json           # Dependencias y configuración
├── database.db           # Base de datos SQLite (auto-generada)
├── public/               # Archivos estáticos
│   ├── index.html        # Página principal
│   ├── login.html        # Página de login
│   ├── registro.html     # Página de registro
│   ├── dashboard.html    # Panel principal
│   ├── styles.css        # Estilos CSS
│   └── dashboard.js      # JavaScript del frontend
└── README.md            # Este archivo
```

### Personalización
- **Colores:** Modifica las variables CSS en `styles.css`
- **Logo:** Reemplaza el texto "DAIS" en los archivos HTML
- **Campos:** Agrega campos en las tablas de la base de datos
- **Validaciones:** Modifica las funciones de validación en `server.js`

## Seguridad
- ✅ Contraseñas hasheadas con bcrypt
- ✅ Sesiones seguras con express-session
- ✅ Validación de datos en servidor y cliente
- ✅ Protección contra inyección SQL
- ✅ Sanitización de entradas de usuario
- ✅ Control de acceso basado en roles

## Soporte
Para soporte técnico o reportar problemas:
1. Verifica que todos los archivos estén presentes
2. Revisa que las dependencias estén instaladas
3. Confirma que el puerto esté disponible
4. Revisa los logs del servidor en la consola