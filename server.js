const express = require('express');
const bodyParser = require('body-parser');
const session = require('express-session');
const fs = require('fs');
const path = require('path');
const helmet = require('helmet');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet({
    contentSecurityPolicy: false, // Allow fonts/styles from CDN for simplicity
}));
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());

// Secure static files access
app.use((req, res, next) => {
    // Block direct access to sensitive files
    const sensitiveFiles = ['.json', '.js', '.env', 'data/'];
    if (sensitiveFiles.some(file => req.url.includes(file))) {
        return res.status(403).send('Forbidden');
    }
    next();
});

app.use(express.static(path.join(__dirname)));

app.use(session({
    secret: 'school-incident-secure-2024-secret-key', // Stronger secret
    resave: false,
    saveUninitialized: false, // Don't save empty sessions
    cookie: { 
        secure: false, // Set to true if using HTTPS
        httpOnly: true, // Prevents client-side JS from reading the cookie
        maxAge: 24 * 60 * 60 * 1000 // Session expires in 24 hours
    }
}));

// Data Paths
const USERS_FILE = path.join(__dirname, 'data', 'users.json');
const PROBLEMS_FILE = path.join(__dirname, 'data', 'problems.json');

// Ensure data directory and files exist
if (!fs.existsSync(path.join(__dirname, 'data'))) {
    fs.mkdirSync(path.join(__dirname, 'data'));
}
if (!fs.existsSync(USERS_FILE)) {
    fs.writeFileSync(USERS_FILE, JSON.stringify([
        { name: '31!', password: '31!!!!!!!' }
    ]));
}
if (!fs.existsSync(PROBLEMS_FILE)) {
    fs.writeFileSync(PROBLEMS_FILE, JSON.stringify([]));
}

// Routes
const requireAuth = (req, res, next) => {
    if (req.session.loggedIn) {
        next();
    } else {
        res.status(401).json({ success: false, message: 'Authentication required' });
    }
};

app.post('/api/login', (req, res) => {
    const { name, password } = req.body;
    const users = JSON.parse(fs.readFileSync(USERS_FILE));
    const user = users.find(u => u.name === name && u.password === password);

    if (user) {
        req.session.loggedIn = true;
        req.session.userName = name;
        res.json({ success: true, name: name });
    } else {
        res.status(401).json({ success: false, message: 'الاسم أو كلمة المرور غير صحيحة' });
    }
});

app.post('/api/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true });
});

app.get('/api/check-auth', (req, res) => {
    if (req.session.loggedIn) {
        res.json({ loggedIn: true, name: req.session.userName });
    } else {
        res.json({ loggedIn: false });
    }
});

app.get('/api/problems', requireAuth, (req, res) => {
    const problems = JSON.parse(fs.readFileSync(PROBLEMS_FILE));
    res.json(problems);
});

app.post('/api/problems', requireAuth, (req, res) => {
    const { title, category, description, date, location } = req.body;
    const problems = JSON.parse(fs.readFileSync(PROBLEMS_FILE));
    
    const newProblem = {
        id: Date.now(),
        title,
        category,
        description,
        date,
        location,
        reportedBy: req.session.userName,
        createdAt: new Date().toISOString()
    };

    problems.push(newProblem);
    fs.writeFileSync(PROBLEMS_FILE, JSON.stringify(problems, null, 2));
    res.json({ success: true, problem: newProblem });
});

// Serve the main index.html for all other routes
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
