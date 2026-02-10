const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

// Database Setup
const db = new sqlite3.Database('./food.db', (err) => {
    if (err) {
        console.error('Error opening database:', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        createTables();
    }
});

function createTables() {
    db.serialize(() => {
        // Users Table
        db.run(`CREATE TABLE IF NOT EXISTS Users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            address TEXT
        )`);

        // Restaurants Table
        db.run(`CREATE TABLE IF NOT EXISTS Restaurants (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            location TEXT NOT NULL
        )`);

        // Menu Table
        db.run(`CREATE TABLE IF NOT EXISTS Menu (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            restaurant_id INTEGER NOT NULL,
            item_name TEXT NOT NULL,
            price REAL NOT NULL,
            image_url TEXT,
            FOREIGN KEY (restaurant_id) REFERENCES Restaurants(id)
        )`);

        // Cart Table
        db.run(`CREATE TABLE IF NOT EXISTS Cart (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            item_id INTEGER NOT NULL,
            quantity INTEGER NOT NULL,
            FOREIGN KEY (user_id) REFERENCES Users(id),
            FOREIGN KEY (item_id) REFERENCES Menu(id)
        )`);

        // Orders Table
        db.run(`CREATE TABLE IF NOT EXISTS Orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            total_amount REAL NOT NULL,
            status TEXT DEFAULT 'Pending',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES Users(id)
        )`);

        // Order_Items Table
        db.run(`CREATE TABLE IF NOT EXISTS Order_Items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_id INTEGER NOT NULL,
            item_id INTEGER NOT NULL,
            quantity INTEGER NOT NULL,
            price REAL NOT NULL,
            FOREIGN KEY (order_id) REFERENCES Orders(id),
            FOREIGN KEY (item_id) REFERENCES Menu(id)
        )`);

        console.log('Tables created or already exist.');
        seedData();
    });
}

function seedData() {
    db.get("SELECT count(*) as count FROM Restaurants", (err, row) => {
        if (err) return console.error(err.message);
        if (row.count === 0) {
            console.log("Seeding data...");
            const stmt = db.prepare("INSERT INTO Restaurants (name, location) VALUES (?, ?)");
            stmt.run("Pizza Palace", "Downtown");
            stmt.run("Burger King", "Uptown");
            stmt.run("Sushi World", "Midtown");
            stmt.finalize();

            // Setup menu items after restaurants are inserted
            // Note: This is a simple seed, assuming IDs 1, 2, 3 are assigned to the above.
            const menuStmt = db.prepare("INSERT INTO Menu (restaurant_id, item_name, price, image_url) VALUES (?, ?, ?, ?)");
            menuStmt.run(1, "Margherita Pizza", 12.99, "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=500&q=80");
            menuStmt.run(1, "Pepperoni Pizza", 14.99, "https://images.unsplash.com/photo-1628840042765-356cda07504e?w=500&q=80");
            menuStmt.run(2, "Cheeseburger", 8.99, "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500&q=80");
            menuStmt.run(2, "Fries", 3.99, "https://images.unsplash.com/photo-1573080496987-8198cb7fcd02?w=500&q=80");
            menuStmt.run(3, "California Roll", 10.99, "https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=500&q=80");
            menuStmt.run(3, "Spicy Tuna Roll", 11.99, "https://images.unsplash.com/photo-1553621042-f6e147245754?w=500&q=80");
            menuStmt.finalize();
            console.log("Data seeded.");
        }
    });
}

// Routes

// 1. User Registration
app.post('/api/register', (req, res) => {
    const { name, email, password, address } = req.body;
    if (!name || !email || !password) {
        return res.status(400).json({ error: "Name, email, and password are required." });
    }
    const sql = "INSERT INTO Users (name, email, password, address) VALUES (?, ?, ?, ?)";
    db.run(sql, [name, email, password, address], function(err) {
        if (err) {
            return res.status(400).json({ error: err.message });
        }
        res.json({ id: this.lastID, name, email, address });
    });
});

// 2. User Login
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    const sql = "SELECT * FROM Users WHERE email = ? AND password = ?";
    db.get(sql, [email, password], (err, row) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        if (row) {
            res.json({ message: "Login successful", user: row });
        } else {
            res.status(401).json({ error: "Invalid email or password" });
        }
    });
});

// 3. Get All Restaurants
app.get('/api/restaurants', (req, res) => {
    const sql = "SELECT * FROM Restaurants";
    db.all(sql, [], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(rows);
    });
});

// 4. Get Menu by Restaurant ID
app.get('/api/menu/:restaurantId', (req, res) => {
    const sql = "SELECT * FROM Menu WHERE restaurant_id = ?";
    db.all(sql, [req.params.restaurantId], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(rows);
    });
});

// 5. Add to Cart
app.post('/api/cart/add', (req, res) => {
    const { user_id, item_id, quantity } = req.body;
    
    // Check if item already in cart
    const checkSql = "SELECT * FROM Cart WHERE user_id = ? AND item_id = ?";
    db.get(checkSql, [user_id, item_id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        
        if (row) {
            // Update quantity
            const newQuantity = row.quantity + quantity;
            const updateSql = "UPDATE Cart SET quantity = ? WHERE id = ?";
            db.run(updateSql, [newQuantity, row.id], function(err) {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ message: "Cart updated", id: row.id, quantity: newQuantity });
            });
        } else {
            // Insert new item
            const insertSql = "INSERT INTO Cart (user_id, item_id, quantity) VALUES (?, ?, ?)";
            db.run(insertSql, [user_id, item_id, quantity], function(err) {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ message: "Item added to cart", id: this.lastID });
            });
        }
    });
});

// 6. Get Cart by User ID
app.get('/api/cart/:userId', (req, res) => {
    const sql = `
        SELECT Cart.id, Cart.quantity, Menu.item_name, Menu.price, Menu.image_url, Menu.id as item_id
        FROM Cart
        JOIN Menu ON Cart.item_id = Menu.id
        WHERE Cart.user_id = ?
    `;
    db.all(sql, [req.params.userId], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// 7. Update Cart Item Quantity
app.post('/api/cart/update', (req, res) => {
    const { id, quantity } = req.body;
    if (quantity <= 0) {
        // Remove item if quantity is 0 or less
        const deleteSql = "DELETE FROM Cart WHERE id = ?";
        db.run(deleteSql, [id], function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ message: "Item removed from cart" });
        });
    } else {
        const updateSql = "UPDATE Cart SET quantity = ? WHERE id = ?";
        db.run(updateSql, [quantity, id], function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ message: "Cart updated" });
        });
    }
});

// 8. Remove Item from Cart
app.post('/api/cart/remove', (req, res) => {
    const { id } = req.body;
    const sql = "DELETE FROM Cart WHERE id = ?";
    db.run(sql, [id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: "Item removed from cart" });
    });
});

// 9. Place Order
app.post('/api/orders/place', (req, res) => {
    const { user_id } = req.body;
    
    // 1. Get cart items
    const getCartSql = `
        SELECT Cart.item_id, Cart.quantity, Menu.price 
        FROM Cart 
        JOIN Menu ON Cart.item_id = Menu.id 
        WHERE user_id = ?
    `;
    
    db.all(getCartSql, [user_id], (err, cartItems) => {
        if (err) return res.status(500).json({ error: err.message });
        if (cartItems.length === 0) return res.status(400).json({ error: "Cart is empty" });
        
        // 2. Calculate total
        const totalAmount = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        
        // 3. Create Order
        const createOrderSql = "INSERT INTO Orders (user_id, total_amount, status) VALUES (?, ?, 'Pending')";
        db.run(createOrderSql, [user_id, totalAmount], function(err) {
            if (err) return res.status(500).json({ error: err.message });
            const orderId = this.lastID;
            
            // 4. Move items to Order_Items
            const orderItemsStmt = db.prepare("INSERT INTO Order_Items (order_id, item_id, quantity, price) VALUES (?, ?, ?, ?)");
            cartItems.forEach(item => {
                orderItemsStmt.run(orderId, item.item_id, item.quantity, item.price);
            });
            orderItemsStmt.finalize();
            
            // 5. Clear Cart
            db.run("DELETE FROM Cart WHERE user_id = ?", [user_id], (err) => {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ message: "Order placed successfully", orderId, totalAmount });
            });
        });
    });
});

// 10. Get User Orders
app.get('/api/orders/:userId', (req, res) => {
    const sql = "SELECT * FROM Orders WHERE user_id = ? ORDER BY created_at DESC";
    db.all(sql, [req.params.userId], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// 11. Add Restaurant (For Admin/Demo)
app.post('/api/restaurants', (req, res) => {
    const { name, location } = req.body;
    const sql = "INSERT INTO Restaurants (name, location) VALUES (?, ?)";
    db.run(sql, [name, location], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ id: this.lastID, name, location });
    });
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
