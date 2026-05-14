import express from 'express';
import fs from 'fs/promises';
import dotenv from 'dotenv';
import cors from 'cors';
import { validar, generarToken, verificarToken } from './routes/clientes.routes.js';

dotenv.config();

const app = express();
const puertoENV = process.env.PORT || 3000;

// ========== ✅ CONFIGURACIÓN CORS CORREGIDA ==========
const allowedOrigins = [
    'http://localhost:5500',
    'http://127.0.0.1:5500',
    'http://localhost:3000',
    'http://127.0.0.1:3000'
];

const corsOptions = {
    origin: function (origin, callback) {
        // Permitir peticiones sin origen (Postman, etc.)
        if (!origin) return callback(null, true);
        
        if (allowedOrigins.indexOf(origin) !== -1) {
            callback(null, true);
        } else {
            console.log('❌ Origen bloqueado por CORS:', origin);
            callback(new Error('Origen no permitido por CORS'));
        }
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
    optionsSuccessStatus: 200
};

app.use(cors(corsOptions));

// ========== MIDDLEWARES ==========
app.use(express.json());

// ========== FUNCIONES CRUD ==========
const archivoClientes = './data/clientes.json';

const leerClientes = async () => {
    const data = await fs.readFile(archivoClientes, 'utf-8');
    return JSON.parse(data);
};

const guardarClientes = async (clientes) => {
    await fs.writeFile(archivoClientes, JSON.stringify(clientes, null, 2));
};

// ========== RUTAS PÚBLICAS ==========
app.get('/', (req, res) => {
    res.send('API funcionando - Backend Multi-Repo');
});

// Ruta de health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'OK', message: 'Servidor funcionando correctamente' });
});

// Login - Devuelve token JWT
app.post('/validar', validar, (req, res) => {
    const token = generarToken(req.user);
    
    res.json({
        success: true,
        message: 'Login exitoso',
        token: token,
        client: {
            id: req.user.id,
            nombre: req.user.nombre,
            email: req.user.email
        }
    });
});

// ========== MIDDLEWARE DE AUTENTICACIÓN ==========
const requireAuth = (req, res, next) => {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Token no proporcionado' });
    }
    
    const token = authHeader.split(' ')[1];
    const decoded = verificarToken(token);
    
    if (!decoded) {
        return res.status(401).json({ error: 'Token inválido o expirado' });
    }
    
    req.user = decoded;
    next();
};

// ========== RUTAS PROTEGIDAS ==========
app.get('/clientes', requireAuth, async (req, res) => {
    try {
        const clientes = await leerClientes();
        const clientesSeguros = clientes.map(({ password, ...resto }) => resto);
        res.json(clientesSeguros);
    } catch (error) {
        res.status(500).json({ error: 'Error al leer los datos.' });
    }
});

app.post('/clientes', requireAuth, async (req, res) => {
    try {
        const clientes = await leerClientes();
        const nuevoCliente = req.body;

        if (!nuevoCliente.nombre) {
            return res.status(400).json({ error: "Falta el campo 'nombre'" });
        }
        
        nuevoCliente.id = clientes.length > 0 ? clientes.at(-1).id + 1 : 1;
        clientes.push(nuevoCliente);
        await guardarClientes(clientes);

        const { password, ...clienteSeguro } = nuevoCliente;
        res.status(201).json(clienteSeguro);
    } catch (error) {
        res.status(500).json({ error: 'Error al guardar el cliente.' });
    }
});

app.put('/clientes/:id', requireAuth, async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        
        if (isNaN(id)) {
            return res.status(400).json({ error: "El ID debe ser un número válido" });
        }
        
        const clientes = await leerClientes();
        const index = clientes.findIndex(c => c.id === id);
        
        if (index === -1) {
            return res.status(404).json({ error: `Cliente con ID ${id} no encontrado` });
        }
        
        const datosActualizados = req.body;
        
        if (datosActualizados.id && datosActualizados.id !== id) {
            return res.status(400).json({ error: "No está permitido cambiar el ID del cliente" });
        }
        
        if (datosActualizados.nombre && datosActualizados.nombre.trim() === '') {
            return res.status(400).json({ error: "El nombre no puede estar vacío" });
        }
        
        const clienteActualizado = { ...clientes[index], ...datosActualizados };
        clientes[index] = clienteActualizado;
        await guardarClientes(clientes);
        
        const { password, ...clienteSeguro } = clienteActualizado;
        res.status(200).json({
            mensaje: "Cliente actualizado exitosamente",
            cliente: clienteSeguro
        });
        
    } catch (error) {
        res.status(500).json({ error: 'Error al actualizar el cliente.' });
    }
});

app.delete('/clientes/:id', requireAuth, async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        let clientes = await leerClientes();
        const index = clientes.findIndex(c => c.id === id);
        
        if (index !== -1) {
            const eliminado = clientes.splice(index, 1);
            await guardarClientes(clientes);
            const { password, ...eliminadoSeguro } = eliminado[0];
            res.json(eliminadoSeguro);
        } else {
            res.status(404).json({ mensaje: "Cliente no encontrado" });
        }
    } catch (error) {
        res.status(500).json({ error: 'Error al eliminar el cliente.' });
    }
});

// ========== INICIAR SERVIDOR ==========
app.listen(puertoENV, () => {
    console.log(`✅ Backend corriendo en http://localhost:${puertoENV}`);
    console.log(`🔒 CORS habilitado para: ${allowedOrigins.join(', ')}`);
    console.log(`🔐 JWT activado para autenticación`);
});