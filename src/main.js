import { onAuthStateChange, getCurrentProfile, signIn, signUp, signOut } from './lib/auth.js';
import { getProblems, createProblem, getProblemById, addComment, subscribeToProblemChanges } from './lib/problems.js';

let currentUser = null;
let currentFilter = 'all';
let currentSearch = '';
let problemsSubscription = null;

const CATEGORIES = [
    { id: 'all', name: 'الكل', icon: 'fa-list' },
    { id: 'التنمر', name: 'التنمر', icon: 'fa-user-shield' },
    { id: 'الغش', name: 'الغش', icon: 'fa-file-contract' },
    { id: 'الطعام', name: 'الطعام', icon: 'fa-utensils' },
    { id: 'المرافق', name: 'المرافق', icon: 'fa-building' },
    { id: 'المعلمين', name: 'المعلمين', icon: 'fa-chalkboard-teacher' },
    { id: 'السياسات', name: 'السياسات', icon: 'fa-gavel' },
    { id: 'أخرى', name: 'أخرى', icon: 'fa-ellipsis-h' }
];

async function init() {
    const loading = document.getElementById('loading');
    const app = document.getElementById('app');

    onAuthStateChange(async (event, session) => {
        if (session) {
            currentUser = await getCurrentProfile();
            renderApp();
            await loadProblems();
            setupRealtimeSubscription();
        } else {
            currentUser = null;
            renderAuthScreen();
        }
        if (loading) loading.remove();
    });
}

function renderAuthScreen() {
    const app = document.getElementById('app');
    app.innerHTML = `
        <div class="auth-container">
            <div class="auth-card">
                <div class="logo" style="justify-content: center; margin-bottom: 2rem; color: var(--primary); font-size: 2rem;">
                    <i class="fas fa-shield-alt"></i>
                    <span>سكاندارك</span>
                </div>
                <h2 id="auth-title">تسجيل الدخول</h2>
                <form id="auth-form">
                    <div class="form-group" id="name-group" style="display: none;">
                        <label>الاسم</label>
                        <input type="text" id="auth-name" placeholder="أدخل اسمك">
                    </div>
                    <div class="form-group">
                        <label>البريد الإلكتروني</label>
                        <input type="email" id="auth-email" required placeholder="example@school.com">
                    </div>
                    <div class="form-group">
                        <label>كلمة المرور</label>
                        <input type="password" id="auth-password" required placeholder="••••••••">
                    </div>
                    <button type="submit" class="btn btn-primary" style="width: 100%;" id="auth-submit">
                        دخول
                    </button>
                </form>
                <div class="auth-toggle">
                    <span id="auth-toggle-text">ليس لديك حساب؟</span>
                    <button id="auth-toggle-btn">إنشاء حساب</button>
                </div>
            </div>
        </div>
    `;

    let isSignUp = false;
    const form = document.getElementById('auth-form');
    const toggleBtn = document.getElementById('auth-toggle-btn');
    const title = document.getElementById('auth-title');
    const submitBtn = document.getElementById('auth-submit');
    const toggleText = document.getElementById('auth-toggle-text');
    const nameGroup = document.getElementById('name-group');

    toggleBtn.onclick = () => {
        isSignUp = !isSignUp;
        if (isSignUp) {
            title.textContent = 'إنشاء حساب جديد';
            submitBtn.textContent = 'إنشاء حساب';
            toggleText.textContent = 'لديك حساب بالفعل؟';
            toggleBtn.textContent = 'تسجيل الدخول';
            nameGroup.style.display = 'block';
            document.getElementById('auth-name').required = true;
        } else {
            title.textContent = 'تسجيل الدخول';
            submitBtn.textContent = 'دخول';
            toggleText.textContent = 'ليس لديك حساب؟';
            toggleBtn.textContent = 'إنشاء حساب';
            nameGroup.style.display = 'none';
            document.getElementById('auth-name').required = false;
        }
    };

    form.onsubmit = async (e) => {
        e.preventDefault();
        const email = document.getElementById('auth-email').value;
        const password = document.getElementById('auth-password').value;
        const name = document.getElementById('auth-name').value;

        try {
            if (isSignUp) {
                await signUp(email, password, name);
                showToast('تم إنشاء الحساب بنجاح!', 'success');
            } else {
                await signIn(email, password);
                showToast('مرحباً بك!', 'success');
            }
        } catch (error) {
            showToast(error.message, 'error');
        }
    };
}

function renderApp() {
    const app = document.getElementById('app');
    app.innerHTML = `
        <header>
            <div class="container header-content">
                <div class="logo">
                    <i class="fas fa-shield-alt"></i>
                    <span>سكاندارك</span>
                </div>
                <div class="header-actions">
                    <button class="btn btn-primary" id="new-problem-btn">
                        <i class="fas fa-plus"></i>
                        إبلاغ جديد
                    </button>
                    <button class="btn btn-secondary" id="logout-btn">
                        <i class="fas fa-sign-out-alt"></i>
                        خروج
                    </button>
                    <button class="theme-toggle" id="theme-toggle">
                        <i class="fas fa-moon"></i>
                    </button>
                </div>
            </div>
        </header>

        <section class="hero">
            <div class="container">
                <h1>نظام الإبلاغ عن حوادث المدرسة</h1>
                <p>منصة آمنة للطلاب للإبلاغ عن المشاكل والمساهمة في تحسين بيئة المدرسة</p>
            </div>
        </section>

        <div class="container main-content">
            <div class="content-wrapper">
                <aside class="sidebar">
                    <h2>التصنيفات</h2>
                    <ul class="categories" id="categories"></ul>
                    <div class="stats">
                        <h3>الإحصائيات</h3>
                        <div class="stat-item">
                            <span>إجمالي البلاغات</span>
                            <span id="total-count">0</span>
                        </div>
                        <div class="stat-item">
                            <span>قيد المعالجة</span>
                            <span id="pending-count">0</span>
                        </div>
                        <div class="stat-item">
                            <span>تم الحل</span>
                            <span id="solved-count">0</span>
                        </div>
                    </div>
                </aside>

                <main>
                    <div class="search-container">
                        <div class="search-box">
                            <input type="text" id="search-input" placeholder="ابحث عن بلاغ...">
                            <button class="btn btn-primary" id="search-btn">
                                <i class="fas fa-search"></i>
                            </button>
                        </div>
                    </div>

                    <div class="posts-grid" id="posts-container"></div>
                </main>
            </div>
        </div>
    `;

    renderCategories();
    setupEventListeners();
    applyTheme();
}

function renderCategories() {
    const container = document.getElementById('categories');
    if (!container) return;

    container.innerHTML = CATEGORIES.map(cat => `
        <li>
            <button class="category-btn ${currentFilter === cat.id ? 'active' : ''}" data-category="${cat.id}">
                <i class="fas ${cat.icon}"></i>
                ${cat.name}
            </button>
        </li>
    `).join('');

    document.querySelectorAll('.category-btn').forEach(btn => {
        btn.onclick = () => {
            currentFilter = btn.dataset.category;
            document.querySelectorAll('.category-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            loadProblems();
        };
    });
}

function setupEventListeners() {
    const newProblemBtn = document.getElementById('new-problem-btn');
    const logoutBtn = document.getElementById('logout-btn');
    const themeToggle = document.getElementById('theme-toggle');
    const searchBtn = document.getElementById('search-btn');
    const searchInput = document.getElementById('search-input');

    if (newProblemBtn) {
        newProblemBtn.onclick = () => showNewProblemModal();
    }

    if (logoutBtn) {
        logoutBtn.onclick = async () => {
            try {
                await signOut();
                showToast('تم تسجيل الخروج بنجاح', 'success');
            } catch (error) {
                showToast('حدث خطأ', 'error');
            }
        };
    }

    if (themeToggle) {
        themeToggle.onclick = () => {
            document.body.classList.toggle('dark-mode');
            localStorage.setItem('theme', document.body.classList.contains('dark-mode') ? 'dark' : 'light');
            themeToggle.innerHTML = document.body.classList.contains('dark-mode')
                ? '<i class="fas fa-sun"></i>'
                : '<i class="fas fa-moon"></i>';
        };
    }

    if (searchBtn && searchInput) {
        const performSearch = () => {
            currentSearch = searchInput.value.trim();
            loadProblems();
        };
        searchBtn.onclick = performSearch;
        searchInput.onkeypress = (e) => {
            if (e.key === 'Enter') performSearch();
        };
    }
}

function applyTheme() {
    const theme = localStorage.getItem('theme');
    if (theme === 'dark') {
        document.body.classList.add('dark-mode');
        const toggle = document.getElementById('theme-toggle');
        if (toggle) toggle.innerHTML = '<i class="fas fa-sun"></i>';
    }
}

async function loadProblems() {
    try {
        const filters = {
            category: currentFilter,
            search: currentSearch
        };

        const problems = await getProblems(filters);
        renderProblems(problems);
        updateStats(problems);
    } catch (error) {
        console.error('Error loading problems:', error);
        showToast('حدث خطأ في تحميل البلاغات', 'error');
    }
}

function renderProblems(problems) {
    const container = document.getElementById('posts-container');
    if (!container) return;

    if (problems.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-inbox"></i>
                <h3>لا توجد بلاغات</h3>
                <p>لم يتم العثور على أي بلاغات مطابقة</p>
            </div>
        `;
        return;
    }

    container.innerHTML = problems.map(problem => `
        <div class="post-card" data-id="${problem.id}">
            <div class="post-header">
                <div>
                    <h3 class="post-title">${problem.title}</h3>
                    <div class="post-meta">
                        <span><i class="fas fa-map-marker-alt"></i> ${problem.location}</span>
                        <span><i class="fas fa-tag"></i> ${problem.category}</span>
                        <span><i class="fas fa-calendar"></i> ${formatDate(problem.created_at)}</span>
                    </div>
                </div>
                <span class="post-status ${problem.status}">${getStatusText(problem.status)}</span>
            </div>
            <p class="post-description">${truncate(problem.description, 150)}</p>
        </div>
    `).join('');

    document.querySelectorAll('.post-card').forEach(card => {
        card.onclick = () => showProblemDetail(card.dataset.id);
    });
}

function updateStats(problems) {
    document.getElementById('total-count').textContent = problems.length;
    document.getElementById('pending-count').textContent = problems.filter(p => p.status === 'pending').length;
    document.getElementById('solved-count').textContent = problems.filter(p => p.status === 'solved').length;
}

function showNewProblemModal() {
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML = `
        <div class="modal">
            <div class="modal-header">
                <h2>إبلاغ جديد</h2>
                <button class="modal-close"><i class="fas fa-times"></i></button>
            </div>
            <form id="problem-form">
                <div class="form-group">
                    <label>العنوان</label>
                    <input type="text" id="problem-title" required placeholder="عنوان مختصر للمشكلة">
                </div>
                <div class="form-group">
                    <label>التصنيف</label>
                    <select id="problem-category" required>
                        ${CATEGORIES.filter(c => c.id !== 'all').map(c => `
                            <option value="${c.id}">${c.name}</option>
                        `).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label>الموقع</label>
                    <input type="text" id="problem-location" required placeholder="مكان حدوث المشكلة">
                </div>
                <div class="form-group">
                    <label>الوصف</label>
                    <textarea id="problem-description" required placeholder="وصف تفصيلي للمشكلة"></textarea>
                </div>
                <button type="submit" class="btn btn-primary" style="width: 100%;">
                    إرسال البلاغ
                </button>
            </form>
        </div>
    `;

    document.body.appendChild(modal);

    modal.querySelector('.modal-close').onclick = () => modal.remove();
    modal.onclick = (e) => {
        if (e.target === modal) modal.remove();
    };

    document.getElementById('problem-form').onsubmit = async (e) => {
        e.preventDefault();

        const problemData = {
            title: document.getElementById('problem-title').value,
            category: document.getElementById('problem-category').value,
            location: document.getElementById('problem-location').value,
            description: document.getElementById('problem-description').value
        };

        try {
            await createProblem(problemData);
            showToast('تم إرسال البلاغ بنجاح', 'success');
            modal.remove();
            loadProblems();
        } catch (error) {
            showToast('حدث خطأ في إرسال البلاغ', 'error');
        }
    };
}

async function showProblemDetail(id) {
    try {
        const problem = await getProblemById(id);

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal">
                <div class="modal-header">
                    <h2>${problem.title}</h2>
                    <button class="modal-close"><i class="fas fa-times"></i></button>
                </div>
                <div class="problem-detail">
                    <div class="post-meta" style="margin-bottom: 1rem;">
                        <span><i class="fas fa-map-marker-alt"></i> ${problem.location}</span>
                        <span><i class="fas fa-tag"></i> ${problem.category}</span>
                        <span><i class="fas fa-calendar"></i> ${formatDate(problem.created_at)}</span>
                    </div>
                    <span class="post-status ${problem.status}">${getStatusText(problem.status)}</span>
                    <p style="margin-top: 1rem; line-height: 1.8;">${problem.description}</p>

                    <div class="comments-section">
                        <h3>التعليقات (${problem.comments?.length || 0})</h3>
                        <div id="comments-list">
                            ${renderComments(problem.comments || [])}
                        </div>
                        <form id="comment-form" style="margin-top: 1rem;">
                            <div class="form-group">
                                <textarea id="comment-content" placeholder="أضف تعليقاً..." required></textarea>
                            </div>
                            <button type="submit" class="btn btn-primary">إضافة تعليق</button>
                        </form>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        modal.querySelector('.modal-close').onclick = () => modal.remove();
        modal.onclick = (e) => {
            if (e.target === modal) modal.remove();
        };

        document.getElementById('comment-form').onsubmit = async (e) => {
            e.preventDefault();
            const content = document.getElementById('comment-content').value;

            try {
                await addComment(problem.id, content);
                showToast('تم إضافة التعليق', 'success');
                document.getElementById('comment-content').value = '';

                const updatedProblem = await getProblemById(id);
                document.getElementById('comments-list').innerHTML = renderComments(updatedProblem.comments || []);
            } catch (error) {
                showToast('حدث خطأ', 'error');
            }
        };
    } catch (error) {
        showToast('حدث خطأ في تحميل التفاصيل', 'error');
    }
}

function renderComments(comments) {
    if (comments.length === 0) {
        return '<p style="color: var(--gray-500); text-align: center; padding: 1rem;">لا توجد تعليقات بعد</p>';
    }

    return comments.map(comment => `
        <div class="comment">
            <div class="comment-header">
                <strong>${comment.user?.name || 'مستخدم'}</strong>
                <span>${formatDate(comment.created_at)}</span>
            </div>
            <div class="comment-content">${comment.content}</div>
        </div>
    `).join('');
}

function setupRealtimeSubscription() {
    if (problemsSubscription) {
        problemsSubscription.unsubscribe();
    }

    problemsSubscription = subscribeToProblemChanges(() => {
        loadProblems();
    });
}

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => {
        toast.remove();
    }, 3000);
}

function formatDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (minutes < 60) return `منذ ${minutes} دقيقة`;
    if (hours < 24) return `منذ ${hours} ساعة`;
    if (days < 7) return `منذ ${days} يوم`;
    return date.toLocaleDateString('ar-SA');
}

function getStatusText(status) {
    const statuses = {
        'pending': 'قيد الانتظار',
        'in-progress': 'قيد المعالجة',
        'solved': 'تم الحل'
    };
    return statuses[status] || status;
}

function truncate(text, length) {
    if (text.length <= length) return text;
    return text.substring(0, length) + '...';
}

init();
