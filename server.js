const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
//const helmet = require('helmet');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
/*
app.use(
    helmet({
        contentSecurityPolicy: false,
        crossOriginEmbedderPolicy: false
    })
);
*/
app.use(cors());
app.use(express.json());
app.use(express.static('public'));
app.get('/test', (req, res) => {
    res.send('SERVER UPDATED');
});

let db;

// ================= DATABASE =================

async function connectDB() {
    try {
        db = await mysql.createPool({
            host: process.env.DB_HOST,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            database: process.env.DB_NAME,
            waitForConnections: true,
            connectionLimit: 10
        });

        console.log('✅ MySQL Connected');

        await createTables();

    } catch (err) {
        console.error('❌ Database Connection Error:', err.message);
    }
}

async function createTables() {

    await db.execute(`
        CREATE TABLE IF NOT EXISTS users (
            id INT AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(255) UNIQUE NOT NULL,
            password VARCHAR(255) NOT NULL,
            role VARCHAR(50) DEFAULT 'user',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);

    await db.execute(`
        CREATE TABLE IF NOT EXISTS products (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            price DECIMAL(10,2) NOT NULL,
            description TEXT,
            image VARCHAR(500),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);

    await db.execute(`
        CREATE TABLE IF NOT EXISTS cart_items (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            product_id INT NOT NULL,
            quantity INT DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
        )
    `);

    await db.execute(`
        CREATE TABLE IF NOT EXISTS orders (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            total_amount DECIMAL(10,2),
            payment_method VARCHAR(100),
            status VARCHAR(50) DEFAULT 'paid',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
    `);

    await db.execute(`
        CREATE TABLE IF NOT EXISTS order_items (
            id INT AUTO_INCREMENT PRIMARY KEY,
            order_id INT NOT NULL,
            product_id INT NOT NULL,
            quantity INT NOT NULL,
            price DECIMAL(10,2),
            FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
            FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
        )
    `);

    console.log('✅ Tables Ready');
}

connectDB();

// ================= JWT =================

function verifyToken(req, res, next) {

    const bearerHeader = req.headers.authorization;

    if (!bearerHeader) {
        return res.status(401).json({
            error: 'Access Denied'
        });
    }

    const token = bearerHeader.split(' ')[1];

    try {

        const verified = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        req.user = verified;

        next();

    } catch (err) {

        return res.status(403).json({
            error: 'Invalid Token'
        });
    }
}

// ================= AUTH =================

app.post('/api/register', async (req, res) => {

    try {

        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({
                error: 'All fields required'
            });
        }

        const [existing] = await db.execute(
            'SELECT * FROM users WHERE username = ?',
            [username]
        );

        if (existing.length > 0) {
            return res.status(400).json({
                error: 'User already exists'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await db.execute(
            'INSERT INTO users (username, password) VALUES (?, ?)',
            [username, hashedPassword]
        );

        res.status(201).json({
            message: 'Registration Successful'
        });

    } catch (err) {

        console.error(err);

        res.status(500).json({
            error: 'Server Error'
        });
    }
});

app.post('/api/login', async (req, res) => {

    try {

        const { username, password } = req.body;

        const [users] = await db.execute(
            'SELECT * FROM users WHERE username = ?',
            [username]
        );

        if (users.length === 0) {
            return res.status(400).json({
                error: 'Invalid Credentials'
            });
        }

        const user = users[0];

        const match = await bcrypt.compare(
            password,
            user.password
        );

        if (!match) {
            return res.status(400).json({
                error: 'Invalid Credentials'
            });
        }

        const token = jwt.sign(
            {
                id: user.id,
                username: user.username,
                role: user.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: '2h'
            }
        );

        res.json({
            token,
            role: user.role
        });

    } catch (err) {

        console.error(err);

        res.status(500).json({
            error: 'Server Error'
        });
    }
});

// ================= PRODUCTS =================

app.get('/api/products', async (req, res) => {

    try {

        const [products] = await db.execute(
            'SELECT * FROM products'
        );

        res.json(products);

    } catch (err) {

        console.error(err);

        res.status(500).json({
            error: 'Failed to fetch products'
        });
    }
});

// ================= CART =================

app.post('/api/cart', verifyToken, async (req, res) => {

    try {

        const userId = req.user.id;

        const { product_id, quantity } = req.body;

        const [existing] = await db.execute(
            'SELECT * FROM cart_items WHERE user_id = ? AND product_id = ?',
            [userId, product_id]
        );

        if (existing.length > 0) {

            await db.execute(
                'UPDATE cart_items SET quantity = quantity + ? WHERE user_id = ? AND product_id = ?',
                [quantity, userId, product_id]
            );

        } else {

            await db.execute(
                'INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)',
                [userId, product_id, quantity]
            );
        }

        res.json({
            message: 'Cart Updated'
        });

    } catch (err) {

        console.error(err);

        res.status(500).json({
            error: 'Cart Error'
        });
    }
});

app.get('/api/cart', verifyToken, async (req, res) => {

    try {

        const [items] = await db.execute(`
            SELECT 
                cart_items.id,
                cart_items.quantity,
                products.name,
                products.price,
                products.image,
                products.id as product_id
            FROM cart_items
            JOIN products
            ON cart_items.product_id = products.id
            WHERE cart_items.user_id = ?
        `, [req.user.id]);

        res.json(items);

    } catch (err) {

        console.error(err);

        res.status(500).json({
            error: 'Failed to load cart'
        });
    }
});

app.put('/api/cart/:productId', verifyToken, async (req, res) => {

    try {

        const { quantity } = req.body;

        await db.execute(
            'UPDATE cart_items SET quantity = ? WHERE user_id = ? AND product_id = ?',
            [quantity, req.user.id, req.params.productId]
        );

        res.json({
            message: 'Quantity Updated'
        });

    } catch (err) {

        console.error(err);

        res.status(500).json({
            error: 'Update Failed'
        });
    }
});

app.delete('/api/cart/:productId', verifyToken, async (req, res) => {

    try {

        await db.execute(
            'DELETE FROM cart_items WHERE user_id = ? AND product_id = ?',
            [req.user.id, req.params.productId]
        );

        res.json({
            message: 'Item Removed'
        });

    } catch (err) {

        console.error(err);

        res.status(500).json({
            error: 'Delete Failed'
        });
    }
});

// ================= CHECKOUT =================

app.post('/api/checkout', verifyToken, async (req, res) => {

    const connection = await db.getConnection();

    try {

        await connection.beginTransaction();

        const userId = req.user.id;

        const [cartItems] = await connection.execute(`
            SELECT 
                cart_items.product_id,
                cart_items.quantity,
                products.price
            FROM cart_items
            JOIN products
            ON cart_items.product_id = products.id
            WHERE cart_items.user_id = ?
        `, [userId]);

        if (cartItems.length === 0) {

            return res.status(400).json({
                error: 'Cart Empty'
            });
        }

        let total = 0;

        cartItems.forEach(item => {
            total += item.price * item.quantity;
        });

        const [orderResult] = await connection.execute(
            'INSERT INTO orders (user_id, total_amount, payment_method) VALUES (?, ?, ?)',
            [userId, total, 'mock_payment']
        );

        const orderId = orderResult.insertId;

        for (const item of cartItems) {

            await connection.execute(
                'INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)',
                [
                    orderId,
                    item.product_id,
                    item.quantity,
                    item.price
                ]
            );
        }

        await connection.execute(
            'DELETE FROM cart_items WHERE user_id = ?',
            [userId]
        );

        await connection.commit();

        res.json({
            message: 'Order Placed Successfully'
        });

    } catch (err) {

        await connection.rollback();

        console.error(err);

        res.status(500).json({
            error: 'Checkout Failed'
        });

    } finally {

        connection.release();
    }
});

// ================= START =================
app.get('/api/test', (req, res) => {
    res.json({ message: 'Backend Working' });
});
app.listen(PORT, () => {

    console.log(`🚀 Server Running: http://localhost:${PORT}`);
});
