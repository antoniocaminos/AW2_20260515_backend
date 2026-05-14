/* area de importacion */
import { Router } from "express";
import { readFile, writeFile } from 'fs/promises';
import jwt from 'jsonwebtoken';              // ✅ NUEVO: Para JWT
import dotenv from 'dotenv';

dotenv.config();

/* area de declaracion */ 
const router = Router();
const clients = JSON.parse(await readFile('./data/clientes.json', 'utf-8'));

// ✅ NUEVO: Función para generar token JWT
export const generarToken = (usuario) => {
    const payload = {
        id: usuario.id,
        email: usuario.email,
        nombre: usuario.nombre
    };
    
    return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '7d' });
};

// ✅ NUEVO: Función para verificar token JWT
export const verificarToken = (token) => {
    try {
        return jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
        return null;
    }
};

/* Exportamos la funcion validar como middleware */
export const validar = async (req, res, next) => {
    const clientMail = req.body.email;
    const clientPass = req.body.password;

    const result = clients.find(c => c.email === clientMail && c.password === clientPass);
    
    if(result) {
        req.user = result;
        next();
    } else {
        res.status(401).json({ message: 'Credenciales inválidas' });
    }
};

/* Ruta POST para validar credenciales */
router.post('/validar', validar, (req, res) => {
    const token = generarToken(req.user);
    res.json({
        message: 'Login exitoso',
        token: token,
        client: {
            id: req.user.id,
            nombre: req.user.nombre,
            email: req.user.email
        }
    });
});

export default router;