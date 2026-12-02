// ============================================================================
// 1. INISIALISASI SUPABASE & STATE GLOBAL
// ============================================================================
const supabaseUrl = 'https://onssvkrjtoqxzdvjbeob.supabase.co';
const supabaseKey = 'sb_publishable_YXYOrvgDRHCxKJ1eorzmjg_1dcrPMmi';
const db = window.supabase.createClient(supabaseUrl, supabaseKey);

let transactions = [];
let categories = [];
let budgets = [];
let savingsGoals = [];
let charityRecords = [];
let debts = [];
let wallets = [];

let currentUser = null;
let editingTransactionId = null;
let dashboardChart = null;
let expenseDonutChart = null;
let incomeDonutChart = null;
let currentChartType = 'bar';
let isBalanceHidden = false;
let currentRekapTab = 'daily';
let customModalCallback = null;
let userProfileData = { full_name: '', phone: '', job: '', address: '', avatar_url: '' };

// State Image Cropper
let cropperImage = new Image();
let currentZoom = 1;
let imageOffsetX = 0;
let imageOffsetY = 0;
let isDragging = false;
let startX = 0;
let startY = 0;

// ============================================================================
// 2. TEMA, STATUS VVIP & NAVIGASI SIDEBAR
// ============================================================================
function toggleTheme() {
    document.documentElement.classList.toggle('dark');
    const isDark = document.documentElement.classList.contains('dark');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');

    const icon = document.querySelector('#themeToggleBtn i');
    if (icon) {
        icon.className = isDark ? 'fa-solid fa-sun text-lg text-amber-400' : 'fa-solid fa-moon text-lg';
    }
}

function checkVvipStatus() {
    if (localStorage.getItem('is_vvip_unlocked') === 'true') {
        document.body.classList.add('is-vvip');
    } else {
        document.body.classList.remove('is-vvip');
    }
}

async function activateVvipCode() {
    if (localStorage.getItem('is_vvip_unlocked') === 'true') {
        return await showCustomModal({ title: "Sudah VVIP", message: "Akses VVIP Anda sudah aktif!" });
    }

    const inputCode = await showCustomModal({
        title: "Akses Eksklusif VVIP",
        message: "Masukkan kode rahasia VVIP untuk membuka tampilan elit dan fitur eksklusif:",
        isPrompt: true,
        placeholder: "Ketik kode di sini..."
    });

    if (!inputCode) return;

    if (inputCode.trim().toUpperCase() === "RUSDIPINTAR") {
        localStorage.setItem('is_vvip_unlocked', 'true');
        checkVvipStatus();
        await showCustomModal({ title: "Akses Diberikan!", message: "Selamat! Anda sekarang resmi menjadi member VVIP NgaturDuit." });
        switchPage('home');
    } else {
        await showCustomModal({ title: "Kode Salah", message: "Kode akses yang Anda masukkan tidak valid." });
    }
}

async function deactivateVvip() {
    const confirmed = await showCustomModal({
        title: "Batalkan Akses VVIP?",
        message: "Yakin ingin kembali ke mode standar? Fitur khusus VVIP akan disembunyikan dan tema kembali menjadi biru."
    });

    if (confirmed) {
        localStorage.removeItem('is_vvip_unlocked');
        checkVvipStatus();
        await showCustomModal({ title: "Mode Standar Aktif", message: "Akses VVIP telah dimatikan. Aplikasi kembali ke mode standar." });
        switchPage('home');
    }
}

function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('mobileSidebarOverlay');
    const isDesktop = window.innerWidth >= 1024;

    if (isDesktop) {
        sidebar.classList.toggle('lg:-translate-x-full');
        sidebar.classList.toggle('border-r');
        sidebar.style.width = sidebar.classList.contains('lg:-translate-x-full') ? '0px' : '260px';
    } else {
        sidebar.style.width = '260px';
        if (sidebar.classList.contains('-translate-x-full')) {
            sidebar.classList.remove('-translate-x-full');
            overlay.classList.remove('hidden');
            setTimeout(() => overlay.classList.add('opacity-100'), 10);
        } else {
            sidebar.classList.add('-translate-x-full');
            overlay.classList.remove('opacity-100');
            setTimeout(() => overlay.classList.add('hidden'), 300);
        }
    }
}

// Reset state sidebar otomatis jika ukuran layar berubah antara HP dan Laptop
window.addEventListener('resize', () => {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('mobileSidebarOverlay');
    if (!sidebar) return;

    if (window.innerWidth >= 1024) {
        overlay?.classList.add('hidden');
        overlay?.classList.remove('opacity-100');
        sidebar.classList.remove('-translate-x-full');
        if (!sidebar.classList.contains('lg:-translate-x-full')) {
            sidebar.style.width = '260px';
        }
    } else {
        sidebar.style.width = '260px';
        sidebar.classList.add('-translate-x-full');
    }
});

function switchPage(page) {
    if (['debt', 'savings', 'charity'].includes(page) && localStorage.getItem('is_vvip_unlocked') !== 'true') {
        return showCustomModal({
            title: "Akses Terkunci",
            message: "Fitur ini khusus member VVIP. Buka kuncinya di menu Profil."
        });
    }

    const pages = ['home', 'category', 'masterCategory', 'report', 'charity', 'savings', 'profile', 'debt'];
    const pageTitles = {
        home: "Dashboard Finansial",
        category: "Statistik & Rekap",
        masterCategory: "Master Kategori",
        report: "Laporan Laba Rugi",
        charity: "Catatan Sedekah",
        savings: "Target Impian",
        profile: "Profil Akses",
        debt: "Utang & Piutang"
    };

    pages.forEach(p => {
        const el = document.getElementById(`page-${p}`);
        if (el) {
            el.classList.add('hidden');
            el.classList.remove('flex');
        }
    });

    const activeEl = document.getElementById(`page-${page}`);
    if (activeEl) {
        activeEl.classList.remove('hidden');
        activeEl.classList.add('flex');
    }

    document.getElementById('pageTitleHeader').innerText = pageTitles[page] || "Dashboard";

    pages.forEach(p => {
        const sideEl = document.getElementById(`side-${p}`);
        if (!sideEl) return;

        if (p === 'debt') {
            sideEl.className = p === page
                ? "w-full flex items-center justify-between px-4 py-3 rounded-xl text-left font-bold text-sm transition-all sidebar-active"
                : "w-full flex items-center justify-between px-4 py-3 rounded-xl text-left font-bold text-sm transition-all sidebar-inactive";

            const hasUnpaid = debts.some(d => d.status === 'unpaid');
            sideEl.innerHTML = `<div class="flex items-center gap-3.5"><i class="fa-solid fa-handshake w-5 text-center text-lg"></i> <span>Utang & Piutang</span></div>${hasUnpaid ? '<span class="bg-red-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-full animate-pulse shadow-sm">!</span>' : ''}`;
        } else {
            sideEl.className = p === page
                ? "w-full flex items-center gap-3.5 px-4 py-3 rounded-xl text-left font-bold text-sm transition-all sidebar-active"
                : "w-full flex items-center gap-3.5 px-4 py-3 rounded-xl text-left font-bold text-sm transition-all sidebar-inactive";
        }
    });

    if (page === 'report') applyFilter();

    if (window.innerWidth < 1024) {
        document.getElementById('sidebar').classList.add('-translate-x-full');
        document.getElementById('mobileSidebarOverlay').classList.remove('opacity-100');
        setTimeout(() => document.getElementById('mobileSidebarOverlay').classList.add('hidden'), 300);
    }

    if (page === 'profile') updateProfilePage();
    if (page === 'savings') renderSavingsPage();
    if (page === 'charity') {
        renderCharityPage();
        updateSpecificWalletOptions();
    }
    if (page === 'debt') {
        renderDebtPage();
        const dd = document.getElementById('debtDueDate');
        if (dd && !dd.value) dd.valueAsDate = new Date();
    }

    checkVvipStatus();
}

// ============================================================================
// 3. OTENTIKASI PENGGUNA (LOGIN / REGISTER / LOGOUT)
// ============================================================================
db.auth.onAuthStateChange((event, session) => {
    if (session) {
        currentUser = session.user;
        document.getElementById('authContainer').classList.add('hidden');
        document.getElementById('mainApp').classList.remove('hidden');
        init();
    } else {
        currentUser = null;
        document.getElementById('authContainer').classList.remove('hidden');
        document.getElementById('mainApp').classList.add('hidden');
        transactions = [];
        categories = [];
        wallets = [];
    }
});

async function handleAuth(actionType, btnEl = null) {
    const emailInput = document.getElementById('authEmail');
    const passInput = document.getElementById('authPassword');
    const email = emailInput ? emailInput.value.trim() : '';
    const password = passInput ? passInput.value : '';

    if (!email || !password) {
        return alert("Harap isi Alamat Email dan Kata Sandi terlebih dahulu!");
    }

    if (password.length < 6) {
        return alert("Kata sandi minimal harus 6 karakter!");
    }

    const btn = btnEl || document.querySelector(`button[onclick*="handleAuth('${actionType}')"]`);
    const originalText = btn ? btn.innerText : '';
    if (btn) {
        btn.disabled = true;
        btn.innerText = "Memproses...";
    }

    try {
        if (actionType === 'login') {
            const { error } = await db.auth.signInWithPassword({ email, password });
            if (error) {
                if (error.message.includes('Invalid login credentials')) {
                    alert("Email atau kata sandi salah. Jika belum punya akun, silakan klik 'Daftar Akun Baru'.");
                } else if (error.message.includes('Email not confirmed')) {
                    alert("Email Anda belum dikonfirmasi. Silakan cek kotak masuk atau folder spam email Anda.");
                } else {
                    alert("Gagal masuk: " + error.message);
                }
            }
        } else if (actionType === 'register' || actionType === 'signup') {
            const { data, error } = await db.auth.signUp({ email, password });
            if (error) {
                if (error.message.includes('already registered')) {
                    alert("Email ini sudah terdaftar! Silakan langsung klik 'Masuk Aplikasi'.");
                } else {
                    alert("Gagal mendaftar: " + error.message);
                }
            } else if (data?.user && !data?.session) {
                alert("Pendaftaran berhasil! Silakan cek kotak masuk (atau folder Spam) email Anda untuk verifikasi akun sebelum masuk.");
            } else if (data?.session) {
                alert("Pendaftaran berhasil! Selamat datang di NgaturDuit.");
            }
        }
    } catch (err) {
        alert("Terjadi kesalahan koneksi: " + err.message);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerText = originalText;
        }
    }
}

async function handleLogout() {
    await db.auth.signOut();
}

// ============================================================================
// 4. UTILITAS FORMAT & HELPER DATA
// ============================================================================
function formatRupiah(number) {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0
    }).format(number);
}

function parseRupiah(str) {
    return parseInt(String(str).replace(/[^,\d]/g, ''), 10) || 0;
}

function formatRupiahInput(input) {
    const val = input.value.replace(/[^,\d]/g, '');
    input.value = val ? new Intl.NumberFormat('id-ID').format(parseInt(val, 10)) : '';
}

function getCategoryName(categoryId) {
    if (!categoryId) return 'Tanpa Kategori';
    const cat = categories.find(c => c.id === categoryId);
    return cat ? cat.name : 'Terhapus';
}

function getWalletName(walletId) {
    if (!walletId) return 'Saldo Utama';
    const w = wallets.find(x => x.id === walletId);
    return w ? w.name : 'Terhapus';
}

function getCategoryStyle(catName) {
    const name = (catName || '').toLowerCase();
    if (name.includes('makan') || name.includes('minum') || name.includes('jajan'))
        return { i: 'fa-utensils', c: 'text-orange-600 dark:text-orange-400', b: 'bg-orange-100 dark:bg-orange-900/30' };
    if (name.includes('transport') || name.includes('bensin') || name.includes('tol') || name.includes('parkir'))
        return { i: 'fa-car-side', c: 'text-blue-600 dark:text-blue-400', b: 'bg-blue-100 dark:bg-blue-900/30' };
    if (name.includes('gaji') || name.includes('pemasukan') || name.includes('bonus') || name.includes('profit'))
        return { i: 'fa-money-bill-wave', c: 'text-emerald-600 dark:text-emerald-400', b: 'bg-emerald-100 dark:bg-emerald-900/30' };
    if (name.includes('listrik') || name.includes('tagihan') || name.includes('air') || name.includes('internet'))
        return { i: 'fa-bolt', c: 'text-cyan-600 dark:text-cyan-400', b: 'bg-cyan-100 dark:bg-cyan-900/30' };
    if (name.includes('belanja') || name.includes('baju') || name.includes('skincare'))
        return { i: 'fa-bag-shopping', c: 'text-rose-600 dark:text-rose-400', b: 'bg-rose-100 dark:bg-rose-900/30' };
    if (name.includes('sembako') || name.includes('kebutuhan'))
        return { i: 'fa-basket-shopping', c: 'text-teal-600 dark:text-teal-400', b: 'bg-teal-100 dark:bg-teal-900/30' };
    if (name.includes('sehat') || name.includes('obat') || name.includes('dokter'))
        return { i: 'fa-notes-medical', c: 'text-red-600 dark:text-red-400', b: 'bg-red-100 dark:bg-red-900/30' };
    if (name.includes('hiburan') || name.includes('game') || name.includes('hobi'))
        return { i: 'fa-gamepad', c: 'text-violet-600 dark:text-violet-400', b: 'bg-violet-100 dark:bg-violet-900/30' };
    if (name.includes('sedekah') || name.includes('amal') || name.includes('zakat'))
        return { i: 'fa-hand-holding-heart', c: 'text-indigo-600 dark:text-indigo-400', b: 'bg-indigo-100 dark:bg-indigo-900/30' };
    return { i: 'fa-tag', c: 'text-slate-600 dark:text-slate-400', b: 'bg-slate-200 dark:bg-slate-700/50' };
}

function toggleBalanceVisibility() {
    isBalanceHidden = !isBalanceHidden;
    const eyeIcon = document.getElementById('toggleEyeIcon');
    if (isBalanceHidden) {
        eyeIcon.classList.replace('fa-eye', 'fa-eye-slash');
    } else {
        eyeIcon.classList.replace('fa-eye-slash', 'fa-eye');
    }
    applyFilter();
}

function updateClock() {
    const timeEl = document.getElementById('liveTime');
    if (!timeEl) return;
    const now = new Date();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
    timeEl.innerHTML = `<i class="fa-regular fa-clock text-theme-500"></i> <span>${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} • ${now.getDate()} ${months[now.getMonth()]}</span>`;
}
setInterval(updateClock, 1000);
updateClock();

// ============================================================================
// 5. INISIALISASI DATA AWAL
// ============================================================================
async function init() {
    if (!currentUser) return;

    const dateInput = document.getElementById('date');
    if (dateInput) dateInput.valueAsDate = new Date();

    const today = new Date();
    const defaultMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    const filterMonth = document.getElementById('filterMonth');
    const reportFilterMonth = document.getElementById('reportFilterMonth');
    const statFilterMonth = document.getElementById('statFilterMonth');
    if (statFilterMonth) statFilterMonth.value = defaultMonth;
    if (filterMonth) filterMonth.value = defaultMonth;
    if (reportFilterMonth) reportFilterMonth.value = defaultMonth;

    try {
        await fetchUserProfile();

        const catRes = await db.from('categories').select('*').eq('user_id', currentUser.id);
        if (catRes.data && catRes.data.length > 0) {
            categories = catRes.data;
        } else {
            const defaultCats = [
                { name: 'Gaji Bulanan', type: 'income', user_id: currentUser.id },
                { name: 'Bonus', type: 'income', user_id: currentUser.id },
                { name: 'Makan & Minum', type: 'expense', user_id: currentUser.id },
                { name: 'Transportasi', type: 'expense', user_id: currentUser.id },
                { name: 'Tagihan', type: 'expense', user_id: currentUser.id }
            ];
            const insertDefault = await db.from('categories').insert(defaultCats).select();
            if (insertDefault.data) categories = insertDefault.data;
        }

        const [txRes, budgetRes, savingsRes, charityRes, debtRes, walletRes] = await Promise.all([
            db.from('transactions').select('*').eq('user_id', currentUser.id),
            db.from('budgets').select('*').eq('user_id', currentUser.id),
            db.from('savings_goals').select('*').eq('user_id', currentUser.id),
            db.from('charity_records').select('*').eq('user_id', currentUser.id),
            db.from('debts').select('*').eq('user_id', currentUser.id),
            db.from('wallets').select('*').eq('user_id', currentUser.id)
        ]);

        if (txRes.data) transactions = txRes.data;
        if (budgetRes.data) budgets = budgetRes.data;
        if (savingsRes.data) savingsGoals = savingsRes.data;
        if (charityRes.data) charityRecords = charityRes.data;
        if (debtRes.data) debts = debtRes.data;
        if (walletRes.data) wallets = walletRes.data;

        // Jika bulan berjalan (mis. Desember 2026) belum ada transaksi, otomatis arahkan ke bulan transaksi terbaru
        const hasCurrentMonthTx = transactions.some(t => t.date && t.date.startsWith(defaultMonth));
        if (!hasCurrentMonthTx && transactions.length > 0) {
            const latestDate = [...transactions]
                .map(t => t.date || '')
                .filter(Boolean)
                .sort((a, b) => b.localeCompare(a))[0];

            if (latestDate && latestDate.length >= 7) {
                const activeMonth = latestDate.slice(0, 7);
                if (statFilterMonth) statFilterMonth.value = activeMonth;
                if (filterMonth) filterMonth.value = activeMonth;
                if (reportFilterMonth) reportFilterMonth.value = activeMonth;
            }
        }

        renderWalletCards();
        updateSpecificWalletOptions();

        renderWalletCards();
        updateSpecificWalletOptions();
    } catch (err) {
        console.error("Error init:", err);
    }

    updateCategoryOptions();
    renderMasterCategories();
    populateYearOptions();
    applyFilter();
    checkVvipStatus();
}

// ============================================================================
// 6. PROFIL PENGGUNA & CROPPER FOTO
// ============================================================================
async function fetchUserProfile() {
    if (!currentUser) return;
    try {
        const { data } = await db.from('profiles').select('*').eq('user_id', currentUser.id).single();
        if (data) {
            userProfileData = data;
            document.getElementById('profileFullName').value = data.full_name || '';
            document.getElementById('profilePhone').value = data.phone || '';
            document.getElementById('profileJob').value = data.job || '';
            document.getElementById('profileAddress').value = data.address || '';
            updateHeaderDisplay(data.full_name, data.avatar_url);
        } else {
            updateHeaderDisplay('', '');
        }
    } catch (err) {
        updateHeaderDisplay('', '');
    }
}

function updateHeaderDisplay(fullName, avatarUrl) {
    const displayName = fullName && fullName.trim() !== '' ? fullName : currentUser.email.split('@')[0];
    const displayAvatar = avatarUrl && avatarUrl.trim() !== ''
        ? avatarUrl
        : `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(currentUser.email)}`;

    document.getElementById('headerName').innerText = displayName;
    document.getElementById('sidebarName').innerText = displayName;
    document.getElementById('profileHeaderName').innerText = displayName;
    document.getElementById('headerAvatar').src = displayAvatar;
    document.getElementById('sidebarAvatar').src = displayAvatar;
    document.getElementById('profileAvatarLarge').src = displayAvatar;
}

function updateProfilePage() {
    if (!currentUser) return;
    document.getElementById('profileEmailSubtitle').innerText = currentUser.email;
}

function initImageCropper(input) {
    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = function (e) {
            cropperImage.src = e.target.result;
            cropperImage.onload = function () {
                const canvas = document.getElementById('cropCanvas');
                const size = canvas.width;
                const scaleX = size / cropperImage.width;
                const scaleY = size / cropperImage.height;
                currentZoom = Math.max(scaleX, scaleY);
                imageOffsetX = 0;
                imageOffsetY = 0;
                document.getElementById('cropContainer').classList.remove('hidden');
                drawCroppedCanvas();
            };
        };
        reader.readAsDataURL(input.files[0]);
    }
}

function drawCroppedCanvas() {
    const canvas = document.getElementById('cropCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const size = canvas.width;

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    const scaledWidth = cropperImage.width * currentZoom;
    const scaledHeight = cropperImage.height * currentZoom;
    const x = (size - scaledWidth) / 2 + imageOffsetX;
    const y = (size - scaledHeight) / 2 + imageOffsetY;

    ctx.drawImage(cropperImage, x, y, scaledWidth, scaledHeight);
    ctx.restore();

    const finalBase64 = canvas.toDataURL('image/jpeg', 0.9);
    document.getElementById('profileAvatarLarge').src = finalBase64;
    document.getElementById('headerAvatar').src = finalBase64;
    document.getElementById('sidebarAvatar').src = finalBase64;
}

function adjustZoom(val) {
    currentZoom = parseFloat(val);
    drawCroppedCanvas();
}

// ============================================================================
// 7. MASTER KATEGORI
// ============================================================================
function renderMasterCategories() {
    const listEl = document.getElementById('masterCategoryList');
    if (!listEl) return;
    listEl.innerHTML = '';

    const searchInput = document.getElementById('searchCategoryInput');
    const searchTerm = searchInput ? searchInput.value.toLowerCase().trim() : '';

    let incomeCats = categories.filter(c => c.type === 'income');
    let expenseCats = categories.filter(c => c.type === 'expense');

    if (searchTerm) {
        incomeCats = incomeCats.filter(c => c.name.toLowerCase().startsWith(searchTerm));
        expenseCats = expenseCats.filter(c => c.name.toLowerCase().startsWith(searchTerm));
    }

    const renderGroup = (cats, typeTitle, typeColorClass, badgeClass) => {
        if (cats.length === 0) return;

        listEl.innerHTML += `<tr class="bg-slate-50/80 dark:bg-slate-800/80"><td colspan="3" class="px-5 py-2.5 text-[10px] font-black uppercase tracking-widest ${typeColorClass}">${typeTitle}</td></tr>`;

        cats.forEach(cat => {
            const style = getCategoryStyle(cat.name);
            const catTx = transactions.filter(t => t.category_id === cat.id);
            let txHtml = '';

            if (searchTerm && catTx.length > 0) {
                txHtml = `<div class="mt-4 pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-700/50 space-y-2.5">
                    <p class="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5"><i class="fa-solid fa-list-ul mr-1"></i> Rincian Transaksi (${catTx.length})</p>
                    ${catTx.map(t => `
                        <div class="flex justify-between items-center text-[11px] font-bold border-b border-slate-100 dark:border-slate-700/50 last:border-0 pb-1.5 last:pb-0">
                            <span class="text-slate-600 dark:text-slate-300">${new Date(t.date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })} - ${t.description || 'Tanpa keterangan'}</span>
                            <span class="font-black ${cat.type === 'income' ? 'text-emerald-500' : 'text-rose-500'}">${formatRupiah(t.amount)}</span>
                        </div>
                    `).join('')}
                </div>`;
            } else if (searchTerm && catTx.length === 0) {
                txHtml = `<div class="mt-3 pl-11 text-[10px] font-bold text-slate-400 italic"><i class="fa-solid fa-circle-info mr-1"></i> Belum ada riwayat transaksi.</div>`;
            }

            listEl.innerHTML += `
                <tr class="hover:bg-white dark:hover:bg-slate-700/30 transition-colors border-b border-slate-100 dark:border-slate-700">
                    <td class="px-5 py-4 w-full">
                        <div class="flex items-center gap-3.5">
                            <div class="w-10 h-10 rounded-xl ${style.b} ${style.c} flex items-center justify-center shrink-0 shadow-sm border border-white/50 dark:border-slate-600">
                                <i class="fa-solid ${style.i} text-sm"></i>
                            </div>
                            <div>
                                <p class="font-extrabold text-slate-800 dark:text-white text-sm">${cat.name}</p>
                                <p class="text-[10px] text-slate-400 font-semibold mt-0.5">${catTx.length} Transaksi Tercatat</p>
                            </div>
                        </div>
                        ${txHtml}
                    </td>
                    <td class="px-5 py-4 align-top pt-6">
                        <span class="px-2.5 py-1 ${badgeClass} text-[10px] rounded-lg font-black uppercase shadow-sm">${cat.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}</span>
                    </td>
                    <td class="px-5 py-4 text-center align-top pt-5">
                        <button onclick="deleteCategory('${cat.id}')" class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 flex items-center justify-center mx-auto transition-colors shadow-sm" title="Hapus Kategori">
                            <i class="fa-solid fa-trash-can text-xs"></i>
                        </button>
                    </td>
                </tr>
            `;
        });
    };

    renderGroup(incomeCats, 'Pemasukan', 'text-emerald-600 dark:text-emerald-400', 'bg-emerald-100 text-emerald-600 border border-emerald-200');
    renderGroup(expenseCats, 'Pengeluaran', 'text-rose-600 dark:text-rose-400', 'bg-rose-100 text-rose-600 border border-rose-200');

    if (incomeCats.length === 0 && expenseCats.length === 0) {
        listEl.innerHTML = `<tr><td colspan="3" class="px-5 py-10 text-center"><div class="w-12 h-12 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-3 text-slate-300"><i class="fa-solid fa-magnifying-glass"></i></div><p class="text-slate-400 text-sm font-bold">Kategori tidak ditemukan.</p></td></tr>`;
    }
}

async function deleteCategory(id) {
    if (transactions.some(t => t.category_id === id)) {
        return await showCustomModal({ title: "Perhatian", message: "Kategori sedang digunakan oleh transaksi." });
    }
    const confirmed = await showCustomModal({ title: "Hapus Kategori", message: "Hapus kategori ini dari master data?" });
    if (confirmed) {
        await db.from('categories').delete().eq('id', id);
        categories = categories.filter(c => c.id !== id);
        renderMasterCategories();
        updateCategoryOptions();
    }
}

function updateCategoryOptions() {
    const typeEl = document.querySelector('input[name="type"]:checked');
    const catSelect = document.getElementById('category');
    if (!typeEl || !catSelect) return;

    catSelect.innerHTML = '';
    categories
        .filter(c => c.type === typeEl.value)
        .forEach(cat => {
            catSelect.innerHTML += `<option value="${cat.id}">${cat.name}</option>`;
        });
}

// ============================================================================
// 8. DOMPET & REKENING
// ============================================================================
function updateSpecificWalletOptions() {
    const options = `<option value="">Tanpa Dompet (Langsung Saldo Utama)</option>` +
        wallets.map(w => `<option value="${w.id}">${w.name} (${formatRupiah(w.balance)})</option>`).join('');

    ['walletSelect', 'charityWalletSelect', 'debtWalletSelect'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = options;
    });
}

function renderWalletCards() {
    const container = document.getElementById('walletCardList');
    if (!container) return;
    container.innerHTML = '';

    if (wallets.length === 0) {
        container.innerHTML = `<p class="text-xs text-slate-400 col-span-full py-6 text-center">Belum ada dompet terdaftar.</p>`;
        return;
    }

    wallets.forEach(w => {
        container.innerHTML += `
            <div class="bg-gradient-to-br from-[var(--card-bg-1)] via-[var(--card-bg-2)] to-[var(--card-bg-3)] border border-theme-500/30 p-6 rounded-[1.5rem] flex flex-col justify-between shadow-sm relative overflow-hidden group hover:scale-[1.02] transition-all">
                <div class="flex justify-between items-start">
                    <div>
                        <h4 class="font-extrabold text-[var(--text-main)] text-lg tracking-wide">${w.name}</h4>
                    </div>
                    <button onclick="deleteWallet('${w.id}')" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/5 hover:bg-red-500/20 text-slate-400 hover:text-red-500 flex items-center justify-center transition-colors">
                        <i class="fa-solid fa-trash-can text-xs"></i>
                    </button>
                </div>
                <div class="mt-8 pt-4 border-t border-[var(--card-border)] flex justify-between items-end">
                    <div>
                        <span class="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] block mb-0.5">Saldo Tersedia</span>
                        <span class="font-black text-theme-500 text-xl tracking-tight">${formatRupiah(w.balance)}</span>
                    </div>
                </div>
            </div>
        `;
    });
}

function openWalletModal() {
    const m = document.getElementById('walletModal');
    m.classList.remove('hidden');
    setTimeout(() => {
        m.classList.add('opacity-100');
        document.getElementById('walletModalContent').classList.replace('scale-95', 'scale-100');
    }, 10);
}

function closeWalletModal() {
    const m = document.getElementById('walletModal');
    m.classList.remove('opacity-100');
    document.getElementById('walletModalContent').classList.replace('scale-100', 'scale-95');
    setTimeout(() => m.classList.add('hidden'), 300);
}

async function submitWalletForm() {
    if (!currentUser) return;
    const name = document.getElementById('walletNameInput').value.trim();
    const balance = parseRupiah(document.getElementById('walletBalanceInput').value);
    if (!name) return alert("Nama dompet harus diisi!");

    const { data } = await db.from('wallets').insert([{ name, balance, user_id: currentUser.id }]).select();
    if (data && data.length > 0) {
        wallets.push(data[0]);
        renderWalletCards();
        updateSpecificWalletOptions();
        closeWalletModal();
        applyFilter();
    }
}

async function deleteWallet(id) {
    const confirmed = await showCustomModal({ title: "Hapus Dompet", message: "Hapus dompet ini?" });
    if (confirmed) {
        await db.from('wallets').delete().eq('id', id);
        wallets = wallets.filter(w => w.id !== id);
        renderWalletCards();
        updateSpecificWalletOptions();
        applyFilter();
    }
}

// ============================================================================
// 9. RINGKASAN DASHBOARD, FILTER & GRAFIK
// ============================================================================
function getFilteredTransactions() {
    let filtered = [...transactions];
    const mode = document.getElementById('filterMode')?.value || 'month';
    const monthVal = document.getElementById('filterMonth')?.value || '';
    const yearVal = document.getElementById('filterYear')?.value || '';

    if (mode === 'month' && monthVal) {
        filtered = filtered.filter(t => t.date && t.date.startsWith(monthVal));
    } else if (mode === 'year' && yearVal) {
        filtered = filtered.filter(t => t.date && t.date.startsWith(yearVal));
    }

    const search = (document.getElementById('searchInput')?.value || '').toLowerCase().trim();
    if (search) {
        filtered = filtered.filter(t =>
            (t.description || '').toLowerCase().includes(search) ||
            getCategoryName(t.category_id).toLowerCase().includes(search)
        );
    }

    return filtered;
}

function applyFilter() {
    const filtered = getFilteredTransactions();
    updateSummary(filtered);
    // Gunakan seluruh 'transactions' agar Pemasukan & Pengeluaran Terakhir di Dashboard tidak pernah kosong
    updateDashboardLists(transactions);
    updateDashboardChart(filtered);
    updateCategoryPage(filtered);
    updateAccountingReports(filtered);
    renderRekapTable();
    requestAnimationFrame(autoFitAllRupiah);
}

function updateSummary(filtered) {
    let totalWalletBalance = 0;
    wallets.forEach(w => totalWalletBalance += Number(w.balance || 0));

    // Hitung transaksi yang memakai "Tanpa Dompet (Langsung Saldo Utama)"
    let netUnassignedTransactions = 0;
    let netAllTransactions = 0;
    transactions.forEach(t => {
        const signedAmt = t.type === 'income' ? Number(t.amount) : -Number(t.amount);
        netAllTransactions += signedAmt;
        if (!t.wallet_id) {
            netUnassignedTransactions += signedAmt;
        }
    });

    const totalBalance = wallets.length > 0
        ? (totalWalletBalance + netUnassignedTransactions)
        : netAllTransactions;

    let inc = 0;
    let exp = 0;
    filtered.forEach(t => {
        if (t.type === 'income') inc += Number(t.amount);
        else exp += Number(t.amount);
    });

    let totalPiutang = 0, piutangUnpaid = 0, piutangOverdue = 0;
    let totalUtang = 0, utangUnpaid = 0, utangOverdue = 0;
    const today = new Date();
    let latestPiutangText = "Belum ada piutang aktif.";
    let latestUtangText = "Belum ada utang aktif.";

    debts.forEach(d => {
        if (d.status === 'unpaid') {
            const isOverdue = new Date(d.due_date) < today;
            const formattedDate = new Date(d.due_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
            const infoText = `<span class="font-bold text-slate-700 dark:text-slate-300">${d.person_name}</span> (${formatRupiah(d.amount)})<br><span class="text-[10px] text-slate-400">Tempo: ${formattedDate}</span>`;

            if (d.type === 'receivable') {
                totalPiutang += Number(d.amount);
                piutangUnpaid++;
                if (isOverdue) piutangOverdue++;
                latestPiutangText = infoText;
            } else {
                totalUtang += Number(d.amount);
                utangUnpaid++;
                if (isOverdue) utangOverdue++;
                latestUtangText = infoText;
            }
        }
    });

    if (isBalanceHidden) {
        document.getElementById('dashTotalBalance').innerText = 'Rp ••••••••';
        if (document.getElementById('dashTotalPiutang')) document.getElementById('dashTotalPiutang').innerText = 'Rp ••••••';
        if (document.getElementById('dashTotalUtang')) document.getElementById('dashTotalUtang').innerText = 'Rp ••••••';
        document.getElementById('dashTotalIncome').innerText = 'Rp ••••••';
        document.getElementById('dashTotalExpense').innerText = 'Rp ••••••';
    } else {
        document.getElementById('dashTotalBalance').innerText = formatRupiah(totalBalance);
        if (document.getElementById('dashTotalPiutang')) document.getElementById('dashTotalPiutang').innerText = formatRupiah(totalPiutang);
        if (document.getElementById('dashTotalUtang')) document.getElementById('dashTotalUtang').innerText = formatRupiah(totalUtang);
        document.getElementById('dashTotalIncome').innerText = formatRupiah(inc);
        document.getElementById('dashTotalExpense').innerText = formatRupiah(exp);
    }

    if (document.getElementById('dashPiutangDetail')) {
        document.getElementById('dashPiutangDetail').innerHTML = latestPiutangText;
        document.getElementById('dashUtangDetail').innerHTML = latestUtangText;
        document.getElementById('dashPiutangUnpaid').innerText = `${piutangUnpaid} Belum Lunas`;
        document.getElementById('dashPiutangOverdue').innerText = `${piutangOverdue} Lewat Tempo`;
        document.getElementById('dashUtangUnpaid').innerText = `${utangUnpaid} Belum Lunas`;
        document.getElementById('dashUtangOverdue').innerText = `${utangOverdue} Lewat Tempo`;
    }

    const sideDebtBtn = document.getElementById('side-debt');
    if (sideDebtBtn) {
        const hasUnpaid = (piutangUnpaid > 0 || utangUnpaid > 0);
        sideDebtBtn.innerHTML = `<div class="flex items-center gap-3.5"><i class="fa-solid fa-handshake w-5 text-center text-lg"></i> <span>Utang & Piutang</span></div>${hasUnpaid ? '<span class="bg-red-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-full animate-pulse shadow-sm">!</span>' : ''}`;
    }
    requestAnimationFrame(autoFitAllRupiah);
}

function autoFitAllRupiah() {
    const allElements = document.querySelectorAll('h1, h2, h3, h4, p, span, div');

    allElements.forEach(el => {
        if (el.children.length > 1) return;

        const text = (el.textContent || '').trim();
        if (!/^([+-]?\s*Rp|\d+%)/i.test(text)) return;

        // Kembalikan ke ukuran asli class Tailwind terlebih dahulu
        el.style.removeProperty('font-size');
        const computed = window.getComputedStyle(el);
        const baseSize = parseFloat(computed.fontSize) || 0;
        if (baseSize < 17) return;

        const card = el.closest('[class*="rounded-"]') || el.parentElement;
        if (!card) return;

        const cardRect = card.getBoundingClientRect();
        if (cardRect.width <= 0) return;

        const cardStyle = window.getComputedStyle(card);
        const padLeft = parseFloat(cardStyle.paddingLeft) || 0;
        const padRight = parseFloat(cardStyle.paddingRight) || 0;
        const availableWidth = cardRect.width - padLeft - padRight - 10;

        el.style.whiteSpace = 'nowrap';

        // Hanya perkecil JIKA lebar angka melebihi lebar kartu yang tersedia
        if (availableWidth > 0 && el.scrollWidth > availableWidth) {
            const ratio = availableWidth / el.scrollWidth;
            const fittedSize = Math.max(13, Math.floor(baseSize * ratio));
            el.style.setProperty('font-size', `${fittedSize}px`, 'important');
        }
    });
}

// Jalankan otomatis setiap kali halaman/tab diklik, ukuran layar berubah, atau angka diperbarui
document.addEventListener('click', () => setTimeout(autoFitAllRupiah, 60));
window.addEventListener('resize', () => requestAnimationFrame(autoFitAllRupiah));
window.addEventListener('load', () => setTimeout(autoFitAllRupiah, 150));

function updateDashboardLists(filtered) {
    const listIn = document.getElementById('listPemasukanDashboard');
    const listOut = document.getElementById('listPengeluaranDashboard');
    if (!listIn || !listOut) return;

    listIn.innerHTML = '';
    listOut.innerHTML = '';
    const sorted = [...filtered].sort((a, b) => new Date(b.date) - new Date(a.date));
    let inCount = 0;
    let outCount = 0;

    sorted.forEach(t => {
        const catName = getCategoryName(t.category_id);
        const style = getCategoryStyle(catName);
        const descText = t.description ? t.description : catName;
        const pillBadge = `<span class="inline-block mt-1 px-3 py-1 rounded-full text-[10px] font-bold ${style.b} ${style.c}">${descText}</span>`;

        const row = `
            <div class="flex items-center justify-between p-3 hover:bg-slate-50 dark:hover:bg-slate-700/50 rounded-xl border-b border-slate-50 dark:border-slate-700/30 transition-colors group">
                <div class="flex items-start gap-3">
                    <div class="w-10 h-10 rounded-full ${style.b} ${style.c} flex items-center justify-center shrink-0 mt-0.5">
                        <i class="fa-solid ${style.i}"></i>
                    </div>
                    <div>
                        <h4 class="text-xs font-bold text-slate-800 dark:text-white">${catName}</h4>
                        <p class="text-[10px] text-slate-400 font-medium mb-0.5">${new Date(t.date).toLocaleDateString('id-ID')}</p>
                        ${pillBadge}
                    </div>
                </div>
                <div class="flex flex-col items-end gap-2">
                    <div class="text-right">
                        <p class="text-sm font-black ${t.type === 'income' ? 'text-emerald-500' : 'text-red-500'}">${formatRupiah(t.amount)}</p>
                    </div>
                    <div class="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onclick="editTx('${t.id}')" class="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-700 hover:text-theme-600 flex items-center justify-center">
                            <i class="fa-solid fa-pen-to-square text-[10px]"></i>
                        </button>
                        <button onclick="deleteTx('${t.id}')" class="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-700 hover:text-red-500 flex items-center justify-center">
                            <i class="fa-solid fa-trash-can text-[10px]"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;

        if (t.type === 'income') {
            listIn.innerHTML += row;
            inCount++;
        } else {
            listOut.innerHTML += row;
            outCount++;
        }
    });

    if (inCount === 0) listIn.innerHTML = `<div class="p-6 text-center text-xs text-slate-400">Tidak ada pemasukan.</div>`;
    if (outCount === 0) listOut.innerHTML = `<div class="p-6 text-center text-xs text-slate-400">Tidak ada pengeluaran.</div>`;
}

function populateYearOptions() {
    const currentYear = String(new Date().getFullYear());
    const yearsSet = new Set([currentYear]);

    transactions.forEach(t => {
        if (t.date && t.date.length >= 4) {
            yearsSet.add(t.date.substring(0, 4));
        }
    });

    const sortedYears = Array.from(yearsSet).sort((a, b) => b.localeCompare(a));
    const dashYear = document.getElementById('filterYear');
    const reportYear = document.getElementById('reportFilterYear');
    const statYear = document.getElementById('statFilterYear');
    const prevVal = dashYear?.value || currentYear;

    const optionsHtml = sortedYears.map(y => `<option value="${y}">Tahun ${y}</option>`).join('');
    [dashYear, reportYear, statYear].forEach(el => {
        if (el) {
            el.innerHTML = optionsHtml;
            el.value = sortedYears.includes(prevVal) ? prevVal : sortedYears[0];
        }
    });
}

function changeFilterMode(mode) {
    ['filterMode', 'reportFilterMode', 'statFilterMode'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = mode;
    });

    const dashMonth = document.getElementById('filterMonth');
    const reportMonth = document.getElementById('reportFilterMonth');
    const statMonth = document.getElementById('statFilterMonth');

    const dashYearWrap = document.getElementById('filterYearWrap');
    const reportYearWrap = document.getElementById('reportFilterYearWrap');
    const statYearWrap = document.getElementById('statFilterYearWrap');

    if (mode === 'year') populateYearOptions();

    [dashMonth, reportMonth, statMonth].forEach(el => el && el.classList.toggle('hidden', mode !== 'month'));
    [dashYearWrap, reportYearWrap, statYearWrap].forEach(el => el && el.classList.toggle('hidden', mode !== 'year'));

    applyFilter();
}

function syncPeriodFilter(source = 'dashboard') {
    const dashMonth = document.getElementById('filterMonth');
    const reportMonth = document.getElementById('reportFilterMonth');
    const statMonth = document.getElementById('statFilterMonth');

    const dashYear = document.getElementById('filterYear');
    const reportYear = document.getElementById('reportFilterYear');
    const statYear = document.getElementById('statFilterYear');

    const activeMonth = source === 'report' ? reportMonth?.value : source === 'stat' ? statMonth?.value : dashMonth?.value;
    const activeYear = source === 'report' ? reportYear?.value : source === 'stat' ? statYear?.value : dashYear?.value;

    [dashMonth, reportMonth, statMonth].forEach(el => { if (el && activeMonth) el.value = activeMonth; });
    [dashYear, reportYear, statYear].forEach(el => { if (el && activeYear) el.value = activeYear; });

    applyFilter();
}

// ============================================================================
// 10. STATISTIK, REKAPITULASI & LAPORAN AKUNTANSI (MODERN)
// ============================================================================
function switchChartType(type) {
    currentChartType = type;
    ['bar', 'line'].forEach(t => {
        const btn = document.getElementById(`chartTypeBtn-${t}`);
        if (btn) {
            btn.className = t === type
                ? "px-3 py-1.5 text-xs font-extrabold rounded-lg bg-white dark:bg-slate-700 text-theme-600 dark:text-theme-300 shadow-sm flex items-center gap-1.5 transition-all"
                : "px-3 py-1.5 text-xs font-bold rounded-lg text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 flex items-center gap-1.5 transition-all";
        }
    });
    updateDashboardChart(getFilteredTransactions());
}

function switchRekapTab(tab) {
    currentRekapTab = tab;
    ['daily', 'monthly', 'yearly'].forEach(t => {
        const btn = document.getElementById(`rekapBtn-${t}`);
        if (btn) {
            btn.className = t === tab
                ? "px-3 py-1.5 text-xs font-extrabold rounded-lg bg-white dark:bg-slate-700 shadow-sm text-theme-600 dark:text-theme-300 transition-all"
                : "px-3 py-1.5 text-xs font-bold rounded-lg text-slate-500 transition-all";
        }
    });
    renderRekapTable();
    updateDashboardChart(getFilteredTransactions());
}

function renderRekapTable() {
    const tbody = document.getElementById('rekapTableBody');
    const headerPeriode = document.getElementById('rekapHeaderPeriode');
    if (!tbody) return;

    tbody.innerHTML = '';
    headerPeriode.innerText = currentRekapTab === 'daily' ? 'Tanggal' : currentRekapTab === 'monthly' ? 'Bulan' : 'Tahun';

    const groupMap = {};
    transactions.forEach(t => {
        if (!t.date) return;
        const d = new Date(t.date);
        let key = '';
        if (currentRekapTab === 'daily') key = t.date;
        else if (currentRekapTab === 'monthly') key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        else key = `${d.getFullYear()}`;

        if (!groupMap[key]) groupMap[key] = { income: 0, expense: 0, count: 0 };
        if (t.type === 'income') groupMap[key].income += Number(t.amount);
        else groupMap[key].expense += Number(t.amount);
        groupMap[key].count++;
    });

    const keys = Object.keys(groupMap).sort((a, b) => b.localeCompare(a));
    if (keys.length === 0) {
        tbody.innerHTML = `<tr><td colspan="3" class="px-4 py-12 text-center text-slate-400 font-bold"><i class="fa-regular fa-folder-open text-2xl block mb-2 opacity-50"></i>Belum ada data rekap transaksi.</td></tr>`;
        return;
    }

    keys.forEach(k => {
        const data = groupMap[k];
        const net = data.income - data.expense;
        let displayLabel = k;

        if (currentRekapTab === 'daily') {
            displayLabel = new Date(k).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
        } else if (currentRekapTab === 'monthly') {
            const [y, m] = k.split('-');
            displayLabel = new Date(y, m - 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
        } else {
            displayLabel = `Tahun ${k}`;
        }

        const netBadgeClass = net >= 0
            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
            : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20';

        tbody.innerHTML += `
            <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-700/40 transition-colors">
                <td class="px-4 py-3.5">
                    <p class="font-extrabold text-slate-800 dark:text-white">${displayLabel}</p>
                    <p class="text-[10px] text-slate-400 font-semibold">${data.count} transaksi</p>
                </td>
                <td class="px-4 py-3.5 text-right space-y-0.5">
                    <p class="text-emerald-600 dark:text-emerald-400 font-extrabold">+ ${formatRupiah(data.income)}</p>
                    <p class="text-rose-500 font-bold text-[11px]">- ${formatRupiah(data.expense)}</p>
                </td>
                <td class="px-4 py-3.5 text-right">
                    <span class="inline-block px-2.5 py-1 rounded-lg font-black text-[11px] ${netBadgeClass}">
                        ${net >= 0 ? '+' : ''}${formatRupiah(net)}
                    </span>
                </td>
            </tr>
        `;
    });
}
function updateAccountingReports(filtered) {
    const incRowsEl = document.getElementById('reportIncomeRows');
    const expRowsEl = document.getElementById('reportExpenseRows');
    const ledgerContainer = document.getElementById('generalLedgerContainer');
    if (!incRowsEl || !expRowsEl || !ledgerContainer) return;

    incRowsEl.innerHTML = '';
    expRowsEl.innerHTML = '';
    ledgerContainer.innerHTML = '';

    let totalInc = 0;
    let totalExp = 0;
    const catMap = {};

    filtered.forEach(t => {
        const catName = getCategoryName(t.category_id);
        if (!catMap[catName]) catMap[catName] = { type: t.type, items: [], total: 0 };
        catMap[catName].items.push(t);
        catMap[catName].total += Number(t.amount);
        if (t.type === 'income') totalInc += Number(t.amount);
        else totalExp += Number(t.amount);
    });

    const incCats = Object.keys(catMap).filter(cat => catMap[cat].type === 'income');
    if (incCats.length === 0) {
        incRowsEl.innerHTML = `<p class="text-xs text-slate-400 italic">Tidak ada pendapatan pada periode ini.</p>`;
    } else {
        incCats.forEach(cat => {
            const style = getCategoryStyle(cat);
            incRowsEl.innerHTML += `
                <div class="flex justify-between items-center py-1">
                    <span class="text-slate-600 dark:text-slate-300 flex items-center gap-2.5 font-semibold">
                        <i class="fa-solid ${style.i} ${style.c} w-4 text-center"></i> ${cat}
                    </span>
                    <span class="font-extrabold text-slate-800 dark:text-white">${formatRupiah(catMap[cat].total)}</span>
                </div>`;
        });
    }
    document.getElementById('reportTotalIncome').innerText = formatRupiah(totalInc);

    const expCats = Object.keys(catMap).filter(cat => catMap[cat].type === 'expense');
    if (expCats.length === 0) {
        expRowsEl.innerHTML = `<p class="text-xs text-slate-400 italic">Tidak ada beban pengeluaran pada periode ini.</p>`;
    } else {
        expCats.forEach(cat => {
            const style = getCategoryStyle(cat);
            expRowsEl.innerHTML += `
                <div class="flex justify-between items-center py-1">
                    <span class="text-slate-600 dark:text-slate-300 flex items-center gap-2.5 font-semibold">
                        <i class="fa-solid ${style.i} ${style.c} w-4 text-center"></i> ${cat}
                    </span>
                    <span class="font-extrabold text-slate-800 dark:text-white">${formatRupiah(catMap[cat].total)}</span>
                </div>`;
        });
    }
    document.getElementById('reportTotalExpense').innerText = formatRupiah(totalExp);

    const netProfit = totalInc - totalExp;
    const netEl = document.getElementById('reportNetProfit');
    netEl.innerText = `${netProfit < 0 ? '-' : ''}${formatRupiah(Math.abs(netProfit))}`;
    netEl.className = `text-xl sm:text-2xl font-black shrink-0 whitespace-nowrap ${netProfit >= 0 ? 'text-amber-400' : 'text-rose-400'}`;

    if (Object.keys(catMap).length === 0) {
        ledgerContainer.innerHTML = `
            <div class="text-center py-10 text-slate-400">
                <i class="fa-regular fa-folder-open text-2xl block mb-2 opacity-50"></i>
                <p class="text-xs font-bold">Belum ada data transaksi pada periode ini.</p>
            </div>`;
        return;
    }

    Object.keys(catMap).forEach(cat => {
        const data = catMap[cat];
        let tableRows = '';

        data.items
            .sort((a, b) => new Date(a.date) - new Date(b.date))
            .forEach(item => {
                tableRows += `
                    <tr class="border-b border-slate-100 dark:border-slate-700/70 hover:bg-slate-50/80 dark:hover:bg-slate-700/30 transition-colors">
                        <td class="px-6 py-3.5 text-xs font-bold text-slate-500 dark:text-slate-400 w-36">${new Date(item.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                        <td class="px-6 py-3.5 text-sm font-semibold text-slate-800 dark:text-white">${item.description || '-'}</td>
                        <td class="px-6 py-3.5 text-sm text-right font-black w-44 ${data.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}">${formatRupiah(item.amount)}</td>
                    </tr>`;
            });

        const style = getCategoryStyle(cat);
        ledgerContainer.innerHTML += `
            <div class="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden mb-5 shadow-sm bg-white dark:bg-slate-800">
                <div class="bg-slate-50 dark:bg-slate-700/30 px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex flex-wrap justify-between items-center gap-2">
                    <h5 class="font-extrabold text-slate-800 dark:text-white flex items-center gap-3">
                        <div class="w-9 h-9 rounded-xl ${style.b} ${style.c} flex items-center justify-center"><i class="fa-solid ${style.i}"></i></div>
                        <span class="text-base">${cat}</span>
                    </h5>
                    <span class="text-xs font-extrabold px-3.5 py-1.5 rounded-xl ${data.type === 'income' ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400' : 'bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-400'}">Total: ${formatRupiah(data.total)}</span>
                </div>
                <div class="overflow-x-auto">
                    <table class="w-full text-left border-collapse">
                        <thead>
                            <tr class="bg-slate-50/60 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-700 text-[10px] uppercase tracking-wider text-slate-400 font-extrabold">
                                <th class="px-6 py-3 w-36">Tanggal</th>
                                <th class="px-6 py-3">Keterangan</th>
                                <th class="px-6 py-3 text-right w-44">Nominal</th>
                            </tr>
                        </thead>
                        <tbody>${tableRows}</tbody>
                    </table>
                </div>
            </div>
        `;
    });
}

function formatCompactRupiah(val) {
    const abs = Math.abs(val);
    if (abs >= 1_000_000_000) return `Rp ${(val / 1_000_000_000).toFixed(1).replace('.0', '')} M`;
    if (abs >= 1_000_000) return `Rp ${(val / 1_000_000).toFixed(1).replace('.0', '')} jt`;
    if (abs >= 1_000) return `Rp ${(val / 1_000).toFixed(0)} rb`;
    return `Rp ${val}`;
}

function updateDashboardChart(filtered) {
    const ctx = document.getElementById('dashboardChart');
    if (!ctx) return;
    if (dashboardChart) dashboardChart.destroy();

    const titleEl = document.getElementById('chartTitleLabel');
    if (titleEl) {
        titleEl.innerText = currentRekapTab === 'daily'
            ? 'Grafik Arus Kas Harian'
            : currentRekapTab === 'monthly'
                ? 'Grafik Arus Kas Bulanan'
                : 'Grafik Arus Kas Tahunan';
    }

    const sourceData = currentRekapTab === 'daily' ? filtered : transactions;
    const groupMap = {};

    [...sourceData]
        .sort((a, b) => new Date(a.date) - new Date(b.date))
        .forEach(t => {
            if (!t.date) return;
            const d = new Date(t.date);
            let key = '';
            let label = '';

            if (currentRekapTab === 'daily') {
                key = t.date;
                label = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
            } else if (currentRekapTab === 'monthly') {
                key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
                label = d.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' });
            } else {
                key = `${d.getFullYear()}`;
                label = `${d.getFullYear()}`;
            }

            if (!groupMap[key]) groupMap[key] = { label, income: 0, expense: 0 };
            if (t.type === 'income') groupMap[key].income += Number(t.amount);
            else groupMap[key].expense += Number(t.amount);
        });

    const sortedKeys = Object.keys(groupMap).sort((a, b) => a.localeCompare(b));
    const labels = sortedKeys.length ? sortedKeys.map(k => groupMap[k].label) : ['Belum ada data'];
    const incomeData = sortedKeys.length ? sortedKeys.map(k => groupMap[k].income) : [0];
    const expenseData = sortedKeys.length ? sortedKeys.map(k => groupMap[k].expense) : [0];

    const isDark = document.documentElement.classList.contains('dark');
    const gridColor = isDark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(148, 163, 184, 0.18)';
    const tickColor = isDark ? '#94a3b8' : '#64748b';

    const canvasCtx = ctx.getContext('2d');
    const incGrad = canvasCtx.createLinearGradient(0, 0, 0, 300);
    incGrad.addColorStop(0, 'rgba(16, 185, 129, 0.9)');
    incGrad.addColorStop(1, 'rgba(16, 185, 129, 0.15)');

    const expGrad = canvasCtx.createLinearGradient(0, 0, 0, 300);
    expGrad.addColorStop(0, 'rgba(244, 63, 94, 0.9)');
    expGrad.addColorStop(1, 'rgba(244, 63, 94, 0.15)');

    const isLine = currentChartType === 'line';

    dashboardChart = new Chart(ctx, {
        type: isLine ? 'line' : 'bar',
        data: {
            labels,
            datasets: [
                {
                    label: 'Pemasukan',
                    data: incomeData,
                    backgroundColor: isLine ? incGrad : '#10b981',
                    borderColor: '#10b981',
                    borderWidth: isLine ? 2.5 : 0,
                    borderRadius: 8,
                    maxBarThickness: 28,
                    fill: isLine,
                    tension: 0.38,
                    pointRadius: isLine ? 4 : 0,
                    pointHoverRadius: 6
                },
                {
                    label: 'Pengeluaran',
                    data: expenseData,
                    backgroundColor: isLine ? expGrad : '#f43f5e',
                    borderColor: '#f43f5e',
                    borderWidth: isLine ? 2.5 : 0,
                    borderRadius: 8,
                    maxBarThickness: 28,
                    fill: isLine,
                    tension: 0.38,
                    pointRadius: isLine ? 4 : 0,
                    pointHoverRadius: 6
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: {
                    position: 'top',
                    align: 'end',
                    labels: {
                        usePointStyle: true,
                        pointStyle: 'circle',
                        boxWidth: 8,
                        color: tickColor,
                        font: { family: '"Plus Jakarta Sans", sans-serif', weight: '700', size: 11 }
                    }
                },
                tooltip: {
                    backgroundColor: '#0f172a',
                    titleColor: '#f8fafc',
                    bodyColor: '#e2e8f0',
                    padding: 12,
                    cornerRadius: 12,
                    callbacks: {
                        label: (context) => ` ${context.dataset.label}: ${formatRupiah(context.parsed.y)}`
                    }
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: {
                        color: tickColor,
                        font: { family: '"Plus Jakarta Sans", sans-serif', weight: '700', size: 11 }
                    }
                },
                y: {
                    beginAtZero: true,
                    border: { display: false },
                    grid: { color: gridColor, tickLength: 0 },
                    ticks: {
                        color: tickColor,
                        font: { family: '"Plus Jakarta Sans", sans-serif', weight: '600', size: 11 },
                        callback: (value) => formatCompactRupiah(value)
                    }
                }
            }
        }
    });
}

function getCategoryChartColor(catName, usedColors = new Set()) {
    const name = (catName || '').toLowerCase();
    let preferred = null;

    if (name.includes('makan') || name.includes('minum') || name.includes('jajan')) preferred = '#f97316';       // Oranye
    else if (name.includes('transport') || name.includes('bensin') || name.includes('tol') || name.includes('parkir')) preferred = '#3b82f6'; // Biru
    else if (name.includes('listrik') || name.includes('tagihan') || name.includes('air') || name.includes('internet')) preferred = '#06b6d4'; // Cyan
    else if (name.includes('pembelian') || name.includes('belanja') || name.includes('baju') || name.includes('skincare')) preferred = '#f43f5e'; // Rose/Merah Muda
    else if (name.includes('top up') || name.includes('topup') || name.includes('pulsa')) preferred = '#f59e0b'; // Amber/Kuning
    else if (name.includes('sembako') || name.includes('kebutuhan')) preferred = '#14b8a6';                      // Teal
    else if (name.includes('sehat') || name.includes('obat') || name.includes('dokter')) preferred = '#ef4444';  // Merah
    else if (name.includes('hiburan') || name.includes('game') || name.includes('hobi')) preferred = '#8b5cf6';  // Ungu
    else if (name.includes('sedekah') || name.includes('amal') || name.includes('zakat')) preferred = '#6366f1'; // Indigo
    else if (name.includes('bonus')) preferred = '#f59e0b';                                                      // Amber
    else if (name.includes('gaji bulanan')) preferred = '#0ea5e9';                                               // Biru Langit
    else if (name.includes('gaji') || name.includes('pemasukan') || name.includes('profit')) preferred = '#10b981'; // Emerald

    const fallbackPalette = [
        '#10b981', '#f43f5e', '#3b82f6', '#f59e0b', '#8b5cf6',
        '#06b6d4', '#f97316', '#ec4899', '#14b8a6', '#6366f1', '#84cc16'
    ];

    if (preferred && !usedColors.has(preferred)) {
        usedColors.add(preferred);
        return preferred;
    }

    const nextColor = fallbackPalette.find(c => !usedColors.has(c)) || fallbackPalette[usedColors.size % fallbackPalette.length];
    usedColors.add(nextColor);
    return nextColor;
}

function updateCategoryPage(filtered) {
    const incList = document.getElementById('incomeCategoryList');
    const expList = document.getElementById('expenseCategoryList');
    if (!incList || !expList) return;

    incList.innerHTML = '';
    expList.innerHTML = '';

    const catTotals = { income: {}, expense: {} };
    let totalInc = 0, totalExp = 0;
    let countInc = 0, countExp = 0;

    filtered.forEach(t => {
        const catName = getCategoryName(t.category_id);
        if (t.type === 'income') {
            catTotals.income[catName] = (catTotals.income[catName] || 0) + Number(t.amount);
            totalInc += Number(t.amount);
            countInc++;
        } else {
            catTotals.expense[catName] = (catTotals.expense[catName] || 0) + Number(t.amount);
            totalExp += Number(t.amount);
            countExp++;
        }
    });

    // Update 4 Kartu KPI
    const net = totalInc - totalExp;
    const savingsRate = totalInc > 0 ? Math.max(0, Math.round((net / totalInc) * 100)) : 0;

    if (document.getElementById('statTotalIncome')) {
        document.getElementById('statTotalIncome').innerText = formatRupiah(totalInc);
        document.getElementById('statIncomeCount').innerText = `${countInc} transaksi masuk`;
        document.getElementById('statTotalExpense').innerText = formatRupiah(totalExp);
        document.getElementById('statExpenseCount').innerText = `${countExp} transaksi keluar`;

        const netEl = document.getElementById('statNetCashflow');
        const netBadge = document.getElementById('statNetBadge');
        netEl.innerText = `${net >= 0 ? '+' : ''}${formatRupiah(net)}`;
        netEl.className = `text-xl sm:text-2xl font-black tracking-tight ${net >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`;

        if (totalInc === 0 && totalExp === 0) {
            netBadge.innerText = 'Belum ada arus kas';
            netBadge.className = 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-100 dark:bg-slate-700 text-slate-500';
        } else if (net >= 0) {
            netBadge.innerHTML = '<i class="fa-solid fa-circle-check"></i> Surplus Positif';
            netBadge.className = 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400';
        } else {
            netBadge.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> Defisit Anggaran';
            netBadge.className = 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/15 text-rose-600 dark:text-rose-400';
        }

        document.getElementById('statSavingsRate').innerText = `${savingsRate}%`;
        const healthBadge = document.getElementById('statHealthBadge');
        if (totalInc === 0) {
            healthBadge.innerText = 'Menunggu pemasukan';
            healthBadge.className = 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-100 dark:bg-slate-700 text-slate-500';
        } else if (savingsRate >= 20) {
            healthBadge.innerHTML = '<i class="fa-solid fa-star"></i> Sangat Sehat (≥20%)';
            healthBadge.className = 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400';
        } else if (savingsRate > 0) {
            healthBadge.innerHTML = '<i class="fa-solid fa-circle-info"></i> Cukup Terkendali';
            healthBadge.className = 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/15 text-amber-600 dark:text-amber-400';
        } else {
            healthBadge.innerHTML = '<i class="fa-solid fa-fire"></i> Boros / Overbudget';
            healthBadge.className = 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/15 text-rose-600 dark:text-rose-400';
        }
    }

    if (document.getElementById('expenseCatTotalBadge')) {
        document.getElementById('expenseCatTotalBadge').innerText = formatRupiah(totalExp);
    }
    if (document.getElementById('incomeCatTotalBadge')) {
        document.getElementById('incomeCatTotalBadge').innerText = formatRupiah(totalInc);
    }

    const sortedExp = Object.entries(catTotals.expense).sort((a, b) => b[1] - a[1]);
    const sortedInc = Object.entries(catTotals.income).sort((a, b) => b[1] - a[1]);

    const formatCategoryPercent = (amt, total) => {
        if (total <= 0 || amt <= 0) return '0%';
        if (amt >= total) return '100%';
        const raw = (amt / total) * 100;
        if (raw >= 99.99) return '99.99%';
        if (raw > 99.9) return `${raw.toFixed(2)}%`;
        if (raw < 0.01) return '<0.01%';
        if (raw < 0.1) return `${raw.toFixed(2)}%`;
        return `${raw.toFixed(1)}%`;
    };

    // Petakan warna unik sesuai masing-masing kategori
    const usedExpColors = new Set();
    const expAssignedColors = sortedExp.map(([cat]) => getCategoryChartColor(cat, usedExpColors));

    const usedIncColors = new Set();
    const incAssignedColors = sortedInc.map(([cat]) => getCategoryChartColor(cat, usedIncColors));

    // Render Progress List Pengeluaran
    if (sortedExp.length === 0) {
        expList.innerHTML = `<div class="text-center py-6 text-xs text-slate-400 font-bold">Belum ada pengeluaran pada periode ini.</div>`;
    } else {
        sortedExp.forEach(([cat, amt], idx) => {
            const rawPct = totalExp > 0 ? (amt / totalExp) * 100 : 0;
            const percentLabel = formatCategoryPercent(amt, totalExp);
            const barWidth = amt > 0 ? Math.max(rawPct, 3) : 0;
            const style = getCategoryStyle(cat);
            const dotColor = expAssignedColors[idx];
            expList.innerHTML += `
                <div>
                    <div class="flex flex-wrap justify-between items-center gap-x-2 gap-y-1 text-xs mb-1.5 font-bold">
                        <span class="text-slate-700 dark:text-slate-200 flex items-center gap-1.5 min-w-0">
                            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${dotColor}"></span>
                            <i class="fa-solid ${style.i} w-3.5 text-center shrink-0" style="color:${dotColor}"></i>
                            <span class="truncate">${cat}</span>
                        </span>
                        <span class="text-slate-600 dark:text-slate-300 font-extrabold shrink-0 whitespace-nowrap flex items-center gap-1.5 ml-auto">
                            <span>${formatRupiah(amt)}</span>
                            <span class="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700/80 text-[10px] font-black text-slate-500 dark:text-slate-300">${percentLabel}</span>
                        </span>
                    </div>
                    <div class="w-full bg-slate-100 dark:bg-slate-700/80 rounded-full h-2 overflow-hidden">
                        <div class="h-full rounded-full transition-all duration-500" style="width: ${barWidth}%; background:${dotColor}"></div>
                    </div>
                </div>
            `;
        });
    }

    // Render Progress List Pemasukan
    if (sortedInc.length === 0) {
        incList.innerHTML = `<div class="text-center py-6 text-xs text-slate-400 font-bold">Belum ada pemasukan pada periode ini.</div>`;
    } else {
        sortedInc.forEach(([cat, amt], idx) => {
            const rawPct = totalInc > 0 ? (amt / totalInc) * 100 : 0;
            const percentLabel = formatCategoryPercent(amt, totalInc);
            const barWidth = amt > 0 ? Math.max(rawPct, 3) : 0;
            const style = getCategoryStyle(cat);
            const dotColor = incAssignedColors[idx];
            incList.innerHTML += `
                <div>
                    <div class="flex flex-wrap justify-between items-center gap-x-2 gap-y-1 text-xs mb-1.5 font-bold">
                        <span class="text-slate-700 dark:text-slate-200 flex items-center gap-1.5 min-w-0">
                            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${dotColor}"></span>
                            <i class="fa-solid ${style.i} w-3.5 text-center shrink-0" style="color:${dotColor}"></i>
                            <span class="truncate">${cat}</span>
                        </span>
                        <span class="text-slate-600 dark:text-slate-300 font-extrabold shrink-0 whitespace-nowrap flex items-center gap-1.5 ml-auto">
                            <span>${formatRupiah(amt)}</span>
                            <span class="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700/80 text-[10px] font-black text-slate-500 dark:text-slate-300">${percentLabel}</span>
                        </span>
                    </div>
                    <div class="w-full bg-slate-100 dark:bg-slate-700/80 rounded-full h-2 overflow-hidden">
                        <div class="h-full rounded-full transition-all duration-500" style="width: ${barWidth}%; background:${dotColor}"></div>
                    </div>
                </div>
            `;
        });
    }

    // Render Donut Charts sesuai warna tiap kategori
    renderCategoryDonut('expenseDonutChart', sortedExp, expAssignedColors, 'expense');
    renderCategoryDonut('incomeDonutChart', sortedInc, incAssignedColors, 'income');
}

function renderCategoryDonut(canvasId, entries, categoryColors, kind) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    if (kind === 'expense' && expenseDonutChart) expenseDonutChart.destroy();
    if (kind === 'income' && incomeDonutChart) incomeDonutChart.destroy();

    const hasData = entries.length > 0;
    const labels = hasData ? entries.map(e => e[0]) : ['Kosong'];
    const actualValues = hasData ? entries.map(e => Number(e[1] || 0)) : [1];
    const totalActual = actualValues.reduce((sum, v) => sum + v, 0);

    // Beri proporsi visual minimum (5% dari total) agar segmen kategori kecil tetap tampak berwarna di lingkaran
    const minSlice = totalActual > 0 ? totalActual * 0.05 : 1;
    const visualValues = hasData
        ? actualValues.map(v => (v > 0 ? Math.max(v, minSlice) : 0))
        : [1];

    const colors = hasData ? categoryColors : ['#e2e8f0'];

    const chartInstance = new Chart(canvas, {
        type: 'doughnut',
        data: {
            labels,
            datasets: [{
                data: visualValues,
                backgroundColor: colors,
                borderWidth: 2.5,
                borderColor: document.documentElement.classList.contains('dark') ? '#1e293b' : '#ffffff',
                hoverOffset: hasData ? 6 : 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '66%',
            plugins: {
                legend: { display: false },
                tooltip: {
                    enabled: hasData,
                    backgroundColor: '#0f172a',
                    padding: 10,
                    cornerRadius: 10,
                    callbacks: {
                        label: (ctx) => {
                            const realVal = actualValues[ctx.dataIndex] || 0;
                            const realPct = totalActual > 0 ? (realVal / totalActual) * 100 : 0;
                            const pctText = realPct > 0 && realPct < 0.01 ? '<0.01%' : `${realPct.toFixed(2)}%`;
                            return ` ${ctx.label}: ${formatRupiah(realVal)} (${pctText})`;
                        }
                    }
                }
            }
        }
    });

    if (kind === 'expense') expenseDonutChart = chartInstance;
    else incomeDonutChart = chartInstance;
}

// ============================================================================
// 11. TRANSAKSI (MODAL, TAMBAH, EDIT, HAPUS)
// ============================================================================
function openModal() {
    updateCategoryOptions();
    updateSpecificWalletOptions();
    const m = document.getElementById('transactionModal');
    m.classList.remove('hidden');
    setTimeout(() => m.classList.add('opacity-100'), 10);
}

function openModalWithParam(type) {
    document.querySelector(`input[name="type"][value="${type}"]`).checked = true;
    updateCategoryOptions();
    openModal();
}

function closeModal() {
    const m = document.getElementById('transactionModal');
    m.classList.remove('opacity-100');
    setTimeout(() => {
        m.classList.add('hidden');
        document.getElementById('transactionForm').reset();
        document.getElementById('date').valueAsDate = new Date();
        editingTransactionId = null;
    }, 300);
}

function editTx(id) {
    const t = transactions.find(x => x.id === id);
    if (!t) return;

    editingTransactionId = id;
    document.querySelector(`input[name="type"][value="${t.type}"]`).checked = true;
    updateCategoryOptions();
    updateSpecificWalletOptions();

    document.getElementById('category').value = t.category_id || '';
    document.getElementById('walletSelect').value = t.wallet_id || '';
    document.getElementById('amount').value = new Intl.NumberFormat('id-ID').format(t.amount);
    document.getElementById('description').value = t.description;
    document.getElementById('date').value = t.date;
    openModal();
}

async function deleteTx(id) {
    const confirmed = await showCustomModal({
        title: "Hapus Transaksi",
        message: "Hapus transaksi ini? Saldo dompet akan disesuaikan kembali."
    });
    if (!confirmed) return;

    const txToDelete = transactions.find(t => t.id === id);
    if (!txToDelete) return;

    await db.from('transactions').delete().eq('id', id);

    if (txToDelete.wallet_id) {
        const targetWallet = wallets.find(w => w.id === txToDelete.wallet_id);
        if (targetWallet) {
            let currentBalance = Number(targetWallet.balance);
            currentBalance += txToDelete.type === 'income' ? -Number(txToDelete.amount) : Number(txToDelete.amount);
            await db.from('wallets').update({ balance: currentBalance }).eq('id', txToDelete.wallet_id);
            targetWallet.balance = currentBalance;
        }
    }

    transactions = transactions.filter(t => t.id !== id);
    renderWalletCards();
    updateSpecificWalletOptions();
    applyFilter();
}

// ============================================================================
// 12. FITUR VVIP: UTANG & PIUTANG, TARGET IMPIAN, SEDEKAH
// ============================================================================
// Helper penyimpanan pilihan dompet/tanpa dompet untuk catatan utang
function getDebtWalletMap() {
    try {
        return JSON.parse(localStorage.getItem('ngaturduit_debt_wallets') || '{}');
    } catch (e) {
        return {};
    }
}

function saveDebtWalletLink(debtId, walletId) {
    if (!debtId) return;
    const map = getDebtWalletMap();
    map[debtId] = walletId || null;
    localStorage.setItem('ngaturduit_debt_wallets', JSON.stringify(map));
}

function getResolvedDebtWalletId(debt) {
    if (!debt) return null;
    if (debt.wallet_id !== undefined && debt.wallet_id !== null && debt.wallet_id !== '') {
        return debt.wallet_id;
    }
    const map = getDebtWalletMap();
    return map[debt.id] || null;
}

async function submitDebtForm() {
    if (!currentUser) return;
    const person_name = document.getElementById('debtPerson').value.trim();
    const type = document.getElementById('debtType').value;
    const amount = parseRupiah(document.getElementById('debtAmount').value);
    const due_date = document.getElementById('debtDueDate').value;
    const rawWallet = document.getElementById('debtWalletSelect')?.value || '';
    const wallet_id = (rawWallet === '' || rawWallet === 'null') ? null : rawWallet;

    if (!person_name || amount <= 0 || !due_date) {
        return await showCustomModal({ title: "Perhatian", message: "Harap isi semua kolom!" });
    }

    const basePayload = {
        user_id: currentUser.id,
        person_name,
        type,
        amount,
        due_date,
        status: 'unpaid'
    };

    // Simpan ke Supabase (mendukung tabel dengan maupun tanpa kolom wallet_id)
    let { data, error } = await db.from('debts').insert([{ ...basePayload, wallet_id }]).select();
    if (error) {
        const retry = await db.from('debts').insert([basePayload]).select();
        data = retry.data;
        error = retry.error;
    }

    if (error) {
        return await showCustomModal({ title: "Gagal Menyimpan", message: error.message });
    }

    if (data && data[0]) {
        data[0].wallet_id = wallet_id;
        saveDebtWalletLink(data[0].id, wallet_id);
        debts.push(data[0]);
    }

    document.getElementById('debtForm').reset();
    updateSpecificWalletOptions();
    renderDebtPage();
    applyFilter();

    const sumberInfo = wallet_id ? `Dompet ${getWalletName(wallet_id)}` : 'Tanpa Dompet (Saldo Utama)';
    alert(`Catatan utang/piutang berhasil disimpan (${sumberInfo}). Saldo akan otomatis disesuaikan saat ditandai Lunas.`);
}

function renderDebtPage() {
    const listEl = document.getElementById('debtTableList');
    if (!listEl) return;
    listEl.innerHTML = '';

    if (debts.length === 0) {
        listEl.innerHTML = `<tr><td colspan="6" class="px-5 py-10 text-center text-slate-400">Belum ada catatan utang atau piutang.</td></tr>`;
        return;
    }

    const today = new Date();
    debts.forEach(d => {
        const isPayable = d.type === 'payable';
        const isOverdue = d.status === 'unpaid' && new Date(d.due_date) < today;
        const linkedWalletId = getResolvedDebtWalletId(d);
        const walletLabel = linkedWalletId ? getWalletName(linkedWalletId) : 'Tanpa Dompet (Saldo Utama)';

        const typeBadge = isPayable
            ? `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 bg-rose-500/10 border border-rose-500/20 text-rose-500 text-[10px] rounded-lg font-extrabold uppercase"><i class="fa-solid fa-arrow-down-left text-[9px]"></i> Saya Ngutang</span>`
            : `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-[10px] rounded-lg font-extrabold uppercase"><i class="fa-solid fa-arrow-up-right text-[9px]"></i> Orang Ngutang</span>`;

        const statusBadge = d.status === 'paid'
            ? `<span class="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-500 text-[11px] font-extrabold"><i class="fa-solid fa-circle-check"></i> Lunas</span>`
            : `<button onclick="toggleDebtStatus('${d.id}', 'paid')" class="text-[11px] font-extrabold bg-amber-500/15 hover:bg-emerald-500 text-amber-600 dark:text-amber-300 hover:text-white border border-amber-500/30 hover:border-emerald-500 px-3.5 py-1.5 rounded-xl transition-all shadow-sm"><i class="fa-solid fa-check mr-1"></i> Tandai Lunas</button>`;

        listEl.innerHTML += `
            <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-700/30 transition-colors">
                <td class="px-5 py-4">
                    <p class="font-extrabold text-slate-800 dark:text-white">${d.person_name}</p>
                    <p class="text-[10px] font-semibold text-slate-400 mt-0.5"><i class="fa-solid fa-wallet mr-1 text-theme-500"></i>${walletLabel}</p>
                </td>
                <td class="px-5 py-4">${typeBadge}</td>
                <td class="px-5 py-4 text-right font-black ${isPayable ? 'text-rose-500' : 'text-emerald-500'}">${formatRupiah(d.amount)}</td>
                <td class="px-5 py-4 text-xs font-bold ${isOverdue ? 'text-rose-500' : 'text-slate-500 dark:text-slate-400'}">${new Date(d.due_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })} ${isOverdue ? '<span class="ml-1 px-1.5 py-0.5 rounded bg-rose-500/15 text-[9px] font-black uppercase">Tempo</span>' : ''}</td>
                <td class="px-5 py-4 text-center">${statusBadge}</td>
                <td class="px-5 py-4 text-center"><button onclick="deleteDebt('${d.id}')" class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-700/70 text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 inline-flex items-center justify-center transition-colors"><i class="fa-solid fa-trash-can text-xs"></i></button></td>
            </tr>
        `;
    });
}

async function toggleDebtStatus(id, newStatus) {
    if (!currentUser) return;
    const debt = debts.find(d => String(d.id) === String(id));
    if (!debt || debt.status === newStatus) return;

    const amount = Number(debt.amount || 0);
    const isPayable = debt.type === 'payable'; // 'payable' = Saya Ngutang -> Pengeluaran (saldo berkurang)
    const txType = isPayable ? 'expense' : 'income';
    const walletId = getResolvedDebtWalletId(debt);
    const targetWallet = walletId ? wallets.find(w => String(w.id) === String(walletId)) : null;

    // 1. Update status menjadi Lunas di database
    const { error: debtErr } = await db.from('debts').update({ status: newStatus }).eq('id', id);
    if (debtErr) {
        return alert('Gagal memperbarui status utang: ' + debtErr.message);
    }
    debt.status = newStatus;

    // 2. Catat mutasi ke tabel transactions agar Saldo Utama otomatis berkurang/bertambah
    const matchedCat = categories.find(c =>
        c.type === txType && /utang|piutang|cicilan|tagihan/i.test(c.name || '')
    ) || categories.find(c => c.type === txType) || categories[0];

    const todayIso = new Date().toISOString().split('T')[0];
    const descText = isPayable
        ? `Pelunasan Utang: ${debt.person_name}`
        : `Pelunasan Piutang: ${debt.person_name}`;

    const { data: txInserted } = await db.from('transactions').insert([{
        user_id: currentUser.id,
        type: txType,
        category_id: matchedCat ? matchedCat.id : null,
        wallet_id: targetWallet ? targetWallet.id : null,
        amount: amount,
        description: descText,
        date: todayIso
    }]).select();

    if (txInserted && txInserted[0]) {
        transactions.push(txInserted[0]);
    }

    // 3. Jika memakai dompet tertentu, kurangi / tambah saldo dompet tersebut di database
    if (targetWallet) {
        const delta = isPayable ? -amount : amount;
        const updatedWalletBalance = Number(targetWallet.balance || 0) + delta;
        await db.from('wallets').update({ balance: updatedWalletBalance }).eq('id', targetWallet.id);
        targetWallet.balance = updatedWalletBalance;
    }

    renderWalletCards();
    updateSpecificWalletOptions();
    renderDebtPage();
    applyFilter();

    const targetText = targetWallet
        ? `Saldo Utama & Dompet ${targetWallet.name}`
        : 'Saldo Utama (Tanpa Dompet)';
    const arahText = isPayable ? 'berkurang' : 'bertambah';

    alert(`Berhasil ditandai Lunas! ${targetText} otomatis ${arahText} sebesar ${formatRupiah(amount)}.`);
}

async function deleteDebt(id) {
    const confirmed = await showCustomModal({ title: "Hapus", message: "Hapus catatan ini?" });
    if (confirmed) {
        await db.from('debts').delete().eq('id', id);
        debts = debts.filter(d => d.id !== id);
        renderDebtPage();
        applyFilter();
    }
}

function renderSavingsPage() {
    const grid = document.getElementById('savingsGrid');
    if (!grid) return;
    grid.innerHTML = '';

    if (savingsGoals.length === 0) {
        grid.innerHTML = `<div class="col-span-2 py-10 text-center text-slate-400">Belum ada target tabungan. Mulai buat impian pertama Anda!</div>`;
        return;
    }

    savingsGoals.forEach(g => {
        const pct = g.target_amount > 0 ? Math.min(Math.round((g.current_amount / g.target_amount) * 100), 100) : 0;
        const isDone = pct >= 100;

        grid.innerHTML += `
            <div class="vvip-hover-card bg-white dark:bg-slate-800/90 p-6 rounded-[1.5rem] border border-amber-500/25 shadow-sm flex flex-col justify-between relative overflow-hidden">
                <div class="absolute -right-8 -top-8 w-28 h-28 bg-amber-500/10 rounded-full blur-2xl pointer-events-none"></div>
                <div>
                    <div class="flex justify-between items-start gap-3">
                        <div>
                            <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider mb-2 ${isDone ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30' : 'bg-amber-500/15 text-amber-500 border border-amber-500/30'}">
                                <i class="fa-solid ${isDone ? 'fa-circle-check' : 'fa-gem'} text-[9px]"></i> ${isDone ? 'Target Tercapai' : `${pct}% Terkumpul`}
                            </span>
                            <h4 class="font-black text-slate-800 dark:text-white text-lg tracking-tight">${g.title}</h4>
                        </div>
                        <button onclick="deleteSavings('${g.id}')" class="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-700/70 text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 flex items-center justify-center transition-colors shrink-0">
                            <i class="fa-solid fa-trash-can text-xs"></i>
                        </button>
                    </div>
                    <div class="flex justify-between text-xs font-bold text-slate-400 mt-5 mb-2">
                        <span>Terkumpul: <strong class="text-amber-500">${formatRupiah(g.current_amount)}</strong></span>
                        <span>Target: <strong class="text-slate-600 dark:text-slate-300">${formatRupiah(g.target_amount)}</strong></span>
                    </div>
                    <div class="w-full bg-slate-100 dark:bg-slate-900 rounded-full h-3 p-0.5 border border-slate-200/70 dark:border-slate-700">
                        <div class="vvip-progress-fill h-full rounded-full transition-all duration-700" style="width: ${pct}%"></div>
                    </div>
                </div>
                <button onclick="addSavingsProgress('${g.id}')" class="vvip-btn mt-6 w-full py-3 text-xs rounded-xl flex items-center justify-center gap-2">
                    <i class="fa-solid fa-coins"></i> + Setor Tabungan
                </button>
            </div>
        `;
    });
}

async function addSavingsProgress(id) {
    const goal = savingsGoals.find(g => g.id === id);
    if (!goal) return;

    const nominalStr = await showCustomModal({
        title: `Setor ke ${goal.title}`,
        message: "Masukkan jumlah setoran:",
        isPrompt: true,
        placeholder: "Contoh: 50000"
    });
    const amt = parseRupiah(nominalStr || '0');
    if (amt <= 0) return;

    goal.current_amount = Number(goal.current_amount) + amt;
    await db.from('savings_goals').update({ current_amount: goal.current_amount }).eq('id', id);
    renderSavingsPage();
}

async function deleteSavings(id) {
    const confirmed = await showCustomModal({ title: "Hapus Target", message: "Hapus impian ini?" });
    if (confirmed) {
        await db.from('savings_goals').delete().eq('id', id);
        savingsGoals = savingsGoals.filter(g => g.id !== id);
        renderSavingsPage();
    }
}

function renderCharityPage() {
    const listEl = document.getElementById('charityTableList');
    const totalEl = document.getElementById('totalCharityAmount');
    if (!listEl) return;

    listEl.innerHTML = '';
    let total = 0;

    if (charityRecords.length === 0) {
        listEl.innerHTML = `<tr><td colspan="4" class="px-5 py-10 text-center text-slate-400">Belum ada histori sedekah tercatat.</td></tr>`;
        if (totalEl) totalEl.innerText = formatRupiah(0);
        return;
    }

    charityRecords.forEach(c => {
        total += Number(c.amount);
        listEl.innerHTML += `
            <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-700/30 transition-colors">
                <td class="px-5 py-4 text-xs font-bold text-slate-400">${new Date(c.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                <td class="px-5 py-4"><span class="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-300 text-xs font-extrabold"><i class="fa-solid fa-hand-holding-heart text-[11px]"></i> ${c.type}</span></td>
                <td class="px-5 py-4 text-right font-black text-emerald-500">+ ${formatRupiah(c.amount)}</td>
                <td class="px-5 py-4 text-center"><button onclick="deleteCharity('${c.id}')" class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-700/70 text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 inline-flex items-center justify-center transition-colors"><i class="fa-solid fa-trash-can text-xs"></i></button></td>
            </tr>
        `;
    });

    if (totalEl) totalEl.innerText = formatRupiah(total);
}

async function deleteCharity(id) {
    const confirmed = await showCustomModal({ title: "Hapus Catatan", message: "Hapus sedekah ini?" });
    if (confirmed) {
        await db.from('charity_records').delete().eq('id', id);
        charityRecords = charityRecords.filter(c => c.id !== id);
        renderCharityPage();
    }
}

// ============================================================================
// 13. MODAL KONFIRMASI & BACKUP / RESET DATA
// ============================================================================
function showCustomModal({ title, message, isPrompt = false, placeholder = '' }) {
    return new Promise((resolve) => {
        const modal = document.getElementById('customConfirmModal');
        const content = document.getElementById('customConfirmContent');
        document.getElementById('confirmTitle').innerText = title;
        document.getElementById('confirmMessage').innerText = message;

        const inputWrapper = document.getElementById('confirmInputWrapper');
        const inputEl = document.getElementById('customPromptInput');
        if (isPrompt) {
            inputWrapper.classList.remove('hidden');
            inputEl.placeholder = placeholder;
            inputEl.value = '';
            setTimeout(() => inputEl.focus(), 100);
        } else {
            inputWrapper.classList.add('hidden');
        }

        modal.classList.remove('hidden');
        setTimeout(() => {
            modal.classList.add('opacity-100');
            content.classList.replace('scale-95', 'scale-100');
        }, 10);

        customModalCallback = (result) => {
            modal.classList.remove('opacity-100');
            content.classList.replace('scale-100', 'scale-95');
            setTimeout(() => {
                modal.classList.add('hidden');
                resolve(isPrompt && result ? inputEl.value : result);
            }, 200);
        };
    });
}

function closeCustomModal(result) {
    if (customModalCallback) {
        customModalCallback(result);
        customModalCallback = null;
    }
}

async function exportDataJSON() {
    if (!currentUser) return;
    const confirmed = await showCustomModal({ title: "Backup Data", message: "Unduh file cadangan seluruh data Anda?" });
    if (!confirmed) return;

    const backupData = { transactions, categories, wallets, debts, savingsGoals, charityRecords };
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backupData, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", "backup_ngaturduit.json");
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
}

async function importDataJSON(input) {
    if (!currentUser) return;
    const file = input.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async function (e) {
        try {
            const parsedData = JSON.parse(e.target.result);
            if (parsedData.categories?.length) await db.from('categories').insert(parsedData.categories.map(c => ({ ...c, user_id: currentUser.id })));
            if (parsedData.wallets?.length) await db.from('wallets').insert(parsedData.wallets.map(w => ({ ...w, user_id: currentUser.id })));
            if (parsedData.transactions?.length) await db.from('transactions').insert(parsedData.transactions.map(t => ({ ...t, user_id: currentUser.id })));
            if (parsedData.debts?.length) await db.from('debts').insert(parsedData.debts.map(d => ({ ...d, user_id: currentUser.id })));
            if (parsedData.savingsGoals?.length) await db.from('savings_goals').insert(parsedData.savingsGoals.map(s => ({ ...s, user_id: currentUser.id })));
            if (parsedData.charityRecords?.length) await db.from('charity_records').insert(parsedData.charityRecords.map(c => ({ ...c, user_id: currentUser.id })));

            await showCustomModal({ title: "Berhasil", message: "Seluruh data berhasil dipulihkan secara utuh!" });
            location.reload();
        } catch (err) {
            await showCustomModal({ title: "Gagal", message: "Gagal memulihkan data. Pastikan file JSON valid." });
        } finally {
            input.value = '';
        }
    };
    reader.readAsText(file);
}

async function resetAllData() {
    if (!currentUser) return;

    const confirm1 = await showCustomModal({
        title: "Peringatan Keras!",
        message: "Anda yakin ingin mereset SELURUH data? Semua transaksi, daftar dompet, utang, sedekah, dan impian akan dihapus secara permanen dan tidak dapat dipulihkan."
    });
    if (!confirm1) return;

    const confirmWord = await showCustomModal({
        title: "Konfirmasi Terakhir",
        message: "Ketik 'HAPUS' (tanpa tanda kutip, huruf besar semua) untuk memverifikasi tindakan Anda:",
        isPrompt: true,
        placeholder: "Ketik HAPUS di sini..."
    });

    if (confirmWord !== "HAPUS") {
        await showCustomModal({ title: "Dibatalkan", message: "Kata kunci salah atau dibatalkan. Data Anda aman." });
        return;
    }

    try {
        await db.from('transactions').delete().eq('user_id', currentUser.id);
        await db.from('wallets').delete().eq('user_id', currentUser.id);
        await db.from('debts').delete().eq('user_id', currentUser.id);
        await db.from('savings_goals').delete().eq('user_id', currentUser.id);
        await db.from('charity_records').delete().eq('user_id', currentUser.id);
        await db.from('categories').delete().eq('user_id', currentUser.id);

        await showCustomModal({ title: "Berhasil Di-reset", message: "Seluruh data aplikasi Anda telah dibersihkan seperti baru." });
        location.reload();
    } catch (err) {
        await showCustomModal({ title: "Gagal Reset", message: "Terjadi kesalahan: " + err.message });
    }
}

// ============================================================================
// 14. EKSPOR PDF & EKSPOR / IMPOR EXCEL
// ============================================================================
async function exportReportPDF() {
    if (!currentUser) return;
    const filtered = getFilteredTransactions().sort((a, b) => new Date(a.date) - new Date(b.date));
    if (filtered.length === 0) {
        return await showCustomModal({ title: "Data Kosong", message: "Tidak ada data transaksi pada periode ini untuk diekspor ke PDF." });
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'mm', 'a4');
    const isVvip = localStorage.getItem('is_vvip_unlocked') === 'true';
    const primaryColor = isVvip ? [217, 119, 6] : [37, 99, 235];

    const monthVal = document.getElementById('filterMonth')?.value;
    let periodeLabel = "Semua Periode";
    if (monthVal) {
        const [y, m] = monthVal.split('-');
        periodeLabel = new Date(y, m - 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    }

    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 210, 34, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('NGATURDUIT - LAPORAN KEUANGAN', 14, 15);

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(203, 213, 225);
    const userName = userProfileData.full_name || currentUser.email;
    doc.text(`Pengguna: ${userName}   |   Periode: ${periodeLabel}   |   Dicetak: ${new Date().toLocaleDateString('id-ID')}`, 14, 24);

    let totalInc = 0, totalExp = 0;
    filtered.forEach(t => {
        if (t.type === 'income') totalInc += Number(t.amount);
        else totalExp += Number(t.amount);
    });

    doc.autoTable({
        startY: 40,
        head: [['Ringkasan Laba Rugi', 'Nominal']],
        body: [
            ['Total Pemasukan', formatRupiah(totalInc)],
            ['Total Pengeluaran', formatRupiah(totalExp)],
            ['Laba / Selisih Bersih', formatRupiah(totalInc - totalExp)]
        ],
        theme: 'grid',
        headStyles: { fillColor: primaryColor, textColor: 255, fontStyle: 'bold' },
        columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
        styles: { fontSize: 9.5, cellPadding: 3 }
    });

    const tableRows = filtered.map((t, index) => [
        index + 1,
        new Date(t.date).toLocaleDateString('id-ID'),
        t.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
        getCategoryName(t.category_id),
        getWalletName(t.wallet_id),
        t.description || '-',
        formatRupiah(t.amount)
    ]);

    doc.autoTable({
        startY: doc.lastAutoTable.finalY + 8,
        head: [['No', 'Tanggal', 'Jenis', 'Kategori', 'Dompet', 'Keterangan', 'Nominal']],
        body: tableRows,
        theme: 'striped',
        headStyles: { fillColor: [30, 41, 59], textColor: 255, fontStyle: 'bold' },
        columnStyles: {
            0: { halign: 'center', cellWidth: 10 },
            1: { cellWidth: 24 },
            2: { cellWidth: 24 },
            6: { halign: 'right', fontStyle: 'bold' }
        },
        styles: { fontSize: 8.5, cellPadding: 2.8 },
        didParseCell: function (data) {
            if (data.section === 'body' && data.column.index === 6) {
                const rawType = filtered[data.row.index]?.type;
                data.cell.styles.textColor = rawType === 'income' ? [16, 185, 129] : [225, 29, 72];
            }
        }
    });

    doc.save(`Laporan_NgaturDuit_${monthVal || 'Semua'}.pdf`);
}

async function exportDataExcel() {
    if (!currentUser) return;
    const filtered = getFilteredTransactions().sort((a, b) => new Date(b.date) - new Date(a.date));
    if (filtered.length === 0 && wallets.length === 0) {
        return await showCustomModal({ title: "Data Kosong", message: "Belum ada data transaksi atau dompet untuk diekspor." });
    }

    const wb = XLSX.utils.book_new();

    const txRows = filtered.map(t => ({
        'Tanggal': t.date,
        'Jenis': t.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
        'Kategori': getCategoryName(t.category_id),
        'Dompet': getWalletName(t.wallet_id),
        'Nominal': Number(t.amount),
        'Keterangan': t.description || '-'
    }));
    const wsTx = XLSX.utils.json_to_sheet(txRows);
    wsTx['!cols'] = [{ wch: 14 }, { wch: 14 }, { wch: 20 }, { wch: 18 }, { wch: 16 }, { wch: 32 }];
    XLSX.utils.book_append_sheet(wb, wsTx, 'Transaksi');

    const walletRows = wallets.map(w => ({ 'Nama Dompet': w.name, 'Saldo Tersedia': Number(w.balance) }));
    const wsWallet = XLSX.utils.json_to_sheet(walletRows.length ? walletRows : [{ 'Nama Dompet': 'Belum ada dompet', 'Saldo Tersedia': 0 }]);
    wsWallet['!cols'] = [{ wch: 25 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, wsWallet, 'Dompet');

    if (debts.length > 0) {
        const debtRows = debts.map(d => ({
            'Nama Pihak': d.person_name,
            'Jenis': d.type === 'payable' ? 'Utang (Saya Berutang)' : 'Piutang (Orang Berutang)',
            'Nominal': Number(d.amount),
            'Jatuh Tempo': d.due_date,
            'Status': d.status === 'paid' ? 'Lunas' : 'Belum Lunas'
        }));
        const wsDebt = XLSX.utils.json_to_sheet(debtRows);
        wsDebt['!cols'] = [{ wch: 22 }, { wch: 24 }, { wch: 16 }, { wch: 15 }, { wch: 15 }];
        XLSX.utils.book_append_sheet(wb, wsDebt, 'Utang_Piutang');
    }

    const monthVal = document.getElementById('filterMonth')?.value || 'Semua';
    XLSX.writeFile(wb, `Laporan_NgaturDuit_${monthVal}.xlsx`);
}

function downloadExcelTemplate() {
    const today = new Date().toISOString().split('T')[0];
    const sampleData = [
        { 'Tanggal': today, 'Jenis': 'Pemasukan', 'Kategori': 'Gaji Bulanan', 'Dompet': wallets[0]?.name || 'BCA', 'Nominal': 5000000, 'Keterangan': 'Gaji bulan ini' },
        { 'Tanggal': today, 'Jenis': 'Pengeluaran', 'Kategori': 'Makan & Minum', 'Dompet': wallets[0]?.name || 'BCA', 'Nominal': 35000, 'Keterangan': 'Makan siang' }
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(sampleData);
    ws['!cols'] = [{ wch: 14 }, { wch: 14 }, { wch: 20 }, { wch: 18 }, { wch: 15 }, { wch: 30 }];
    XLSX.utils.book_append_sheet(wb, ws, 'Transaksi');
    XLSX.writeFile(wb, 'Template_Impor_NgaturDuit.xlsx');
}

function normalizeExcelDate(rawDate) {
    if (!rawDate) return new Date().toISOString().split('T')[0];

    if (rawDate instanceof Date && !isNaN(rawDate)) {
        const y = rawDate.getFullYear();
        const m = String(rawDate.getMonth() + 1).padStart(2, '0');
        const d = String(rawDate.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    if (typeof rawDate === 'number') {
        const parsed = XLSX.SSF.parse_date_code(rawDate);
        if (parsed) {
            return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
        }
    }

    const str = String(rawDate).trim();
    const dmyMatch = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (dmyMatch) {
        return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, '0')}-${dmyMatch[1].padStart(2, '0')}`;
    }
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
        return str.slice(0, 10);
    }

    return new Date().toISOString().split('T')[0];
}

async function resolveAutoWalletId(rawWalletName) {
    const cleanName = String(rawWalletName || '').trim();
    const lowerName = cleanName.toLowerCase();

    // 1. Jika kolom Dompet kosong atau diisi "Tanpa Dompet" / "Saldo Utama" -> langsung ke Saldo Utama (wallet_id = null)
    if (
        !cleanName ||
        cleanName === '-' ||
        lowerName === 'tanpa dompet' ||
        lowerName === 'saldo utama' ||
        lowerName.includes('tanpa dompet')
    ) {
        return null;
    }

    // 2. Cari dompet yang sudah ada (case-insensitive)
    const existing = (wallets || []).find(
        w => String(w.name || '').trim().toLowerCase() === lowerName
    );
    if (existing) return existing;

    // 3. Buat dompet baru otomatis dengan kolom 'balance: 0' sesuai struktur tabel wallets
    let { data: created, error } = await db
        .from('wallets')
        .insert([{ user_id: currentUser.id, name: cleanName, balance: 0 }])
        .select()
        .single();

    if (error) {
        const retry = await db
            .from('wallets')
            .insert([{ user_id: currentUser.id, name: cleanName }])
            .select()
            .single();
        created = retry.data;
    }

    if (created) {
        created.balance = Number(created.balance || 0);
        wallets.push(created);
        return created;
    }

    return null;
}

async function resolveAutoCategoryId(rawCatName, txType) {
    const cleanCat = String(rawCatName || '').trim();
    if (cleanCat) {
        const existing = (categories || []).find(
            c => String(c.name || '').trim().toLowerCase() === cleanCat.toLowerCase() && c.type === txType
        );
        if (existing) return existing.id;

        const { data: created } = await db
            .from('categories')
            .insert([{ user_id: currentUser.id, name: cleanCat, type: txType }])
            .select()
            .single();

        if (created) {
            categories.push(created);
            return created.id;
        }
    }

    const fallback = (categories || []).find(c => c.type === txType) || (categories || [])[0];
    return fallback ? fallback.id : null;
}

function normalizeImportedDate(rawVal) {
    if (!rawVal) return new Date().toISOString().split('T')[0];

    if (rawVal instanceof Date && !isNaN(rawVal.getTime())) {
        const y = rawVal.getFullYear();
        const m = String(rawVal.getMonth() + 1).padStart(2, '0');
        const d = String(rawVal.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    if (typeof rawVal === 'number') {
        const utcDays = Math.floor(rawVal - 25569);
        const dt = new Date(utcDays * 86400 * 1000);
        return dt.toISOString().split('T')[0];
    }

    const str = String(rawVal).trim();
    const dmy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;

    if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);

    const parsed = new Date(str);
    return isNaN(parsed.getTime())
        ? new Date().toISOString().split('T')[0]
        : parsed.toISOString().split('T')[0];
}

async function importDataExcel(input) {
    if (!currentUser) return;
    const file = input?.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async function (e) {
        try {
            const data = new Uint8Array(e.target.result);
            const workbook = XLSX.read(data, { type: 'array', cellDates: true });

            const orderedSheets = [
                ...workbook.SheetNames.filter(n => n.toLowerCase().includes('transaksi')),
                ...workbook.SheetNames.filter(n => !n.toLowerCase().includes('transaksi'))
            ];

            let parsedRows = [];
            const typeKeywords = ['jenis', 'tipe', 'type', 'arus', 'jenis transaksi'];
            const amountKeywords = ['nominal', 'jumlah', 'amount', 'total', 'nilai', 'uang'];
            const dateKeywords = ['tanggal', 'tgl', 'date', 'waktu'];
            const catKeywords = ['kategori', 'category', 'pos'];
            const walletKeywords = ['dompet', 'wallet', 'rekening', 'sumber dana', 'metode', 'bank', 'kas', 'akun'];
            const descKeywords = ['keterangan', 'deskripsi', 'catatan', 'uraian', 'description', 'note', 'memo'];

            for (const sheetName of orderedSheets) {
                const matrix = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { header: 1, defval: '' });
                if (!matrix || matrix.length === 0) continue;

                let headerRowIdx = -1;
                let colMap = {};

                for (let r = 0; r < Math.min(matrix.length, 15); r++) {
                    const rowCells = matrix[r].map(c => String(c || '').trim().toLowerCase());
                    const hasAmount = rowCells.some(c => amountKeywords.some(k => c === k || c.includes(k)));
                    const hasTypeOrCat = rowCells.some(c =>
                        [...typeKeywords, ...catKeywords, ...dateKeywords].some(k => c === k || c.includes(k))
                    );

                    if (hasAmount && hasTypeOrCat) {
                        headerRowIdx = r;
                        rowCells.forEach((cell, idx) => {
                            if (colMap.date === undefined && dateKeywords.some(k => cell === k || cell.includes(k))) colMap.date = idx;
                            else if (colMap.type === undefined && typeKeywords.some(k => cell === k || cell.includes(k))) colMap.type = idx;
                            else if (colMap.wallet === undefined && walletKeywords.some(k => cell === k || cell.includes(k))) colMap.wallet = idx;
                            else if (colMap.category === undefined && catKeywords.some(k => cell === k || cell.includes(k))) colMap.category = idx;
                            else if (colMap.description === undefined && descKeywords.some(k => cell === k || cell.includes(k))) colMap.description = idx;
                            else if (colMap.amount === undefined && amountKeywords.some(k => cell === k || cell.includes(k))) colMap.amount = idx;
                        });
                        break;
                    }
                }

                if (headerRowIdx === -1 || colMap.amount === undefined) continue;

                for (let r = headerRowIdx + 1; r < matrix.length; r++) {
                    const row = matrix[r];
                    if (!row || row.every(cell => String(cell || '').trim() === '')) continue;

                    const rawAmt = row[colMap.amount];
                    const cleanAmt = typeof rawAmt === 'number'
                        ? Math.abs(rawAmt)
                        : Math.abs(parseFloat(String(rawAmt || '0').replace(/rp/gi, '').replace(/\./g, '').replace(/,/g, '.').replace(/[^\d.-]/g, ''))) || 0;

                    if (cleanAmt <= 0) continue;

                    const rawType = String(colMap.type !== undefined ? row[colMap.type] : 'pengeluaran').trim().toLowerCase();
                    const txType = (rawType.includes('masuk') || rawType === 'income' || rawType === 'pemasukan' || rawType === '+')
                        ? 'income'
                        : 'expense';

                    parsedRows.push({
                        date: normalizeImportedDate(colMap.date !== undefined ? row[colMap.date] : null),
                        type: txType,
                        rawCategory: colMap.category !== undefined ? row[colMap.category] : '',
                        rawWallet: colMap.wallet !== undefined ? row[colMap.wallet] : '',
                        description: String(colMap.description !== undefined ? row[colMap.description] : '-').trim() || '-',
                        amount: cleanAmt
                    });
                }

                if (parsedRows.length > 0) break;
            }

            if (parsedRows.length === 0) {
                alert('Tidak ada baris transaksi valid yang ditemukan pada file Excel.');
                return;
            }

            const rowsToInsert = [];
            const walletDeltas = {};
            const targetLabels = new Set();

            for (const item of parsedRows) {
                const walletObj = await resolveAutoWalletId(item.rawWallet);
                const categoryId = await resolveAutoCategoryId(item.rawCategory, item.type);
                const signedAmount = item.type === 'income' ? item.amount : -item.amount;

                if (walletObj) {
                    targetLabels.add(walletObj.name);
                    walletDeltas[walletObj.id] = (walletDeltas[walletObj.id] || 0) + signedAmount;
                } else {
                    targetLabels.add('Saldo Utama (Tanpa Dompet)');
                }

                rowsToInsert.push({
                    user_id: currentUser.id,
                    date: item.date,
                    type: item.type,
                    category_id: categoryId,
                    wallet_id: walletObj ? walletObj.id : null,
                    description: item.description,
                    amount: item.amount
                });
            }

            // 1. Simpan seluruh transaksi ke Supabase
            const { error: insertErr } = await db.from('transactions').insert(rowsToInsert);
            if (insertErr) throw insertErr;

            // 2. Perbarui saldo masing-masing dompet yang terpakai di Supabase agar Saldo Utama & Dompet sinkron
            for (const [wId, delta] of Object.entries(walletDeltas)) {
                const wObj = (wallets || []).find(w => String(w.id) === String(wId));
                if (wObj) {
                    const updatedBalance = Number(wObj.balance || 0) + delta;
                    await db.from('wallets').update({ balance: updatedBalance }).eq('id', wObj.id);
                    wObj.balance = updatedBalance;
                }
            }

            // 3. Muat ulang seluruh data & ringkasan dashboard
            if (typeof loadData === 'function') await loadData();
            else if (typeof fetchAllData === 'function') await fetchAllData();
            else if (typeof init === 'function') await init();

            const targetSummary = Array.from(targetLabels).join(', ') || 'Saldo Utama';
            alert(`Berhasil mengimpor ${rowsToInsert.length} transaksi ke: ${targetSummary}. Saldo Utama telah diperbarui otomatis.`);
        } catch (err) {
            console.error('Import Excel Error:', err);
            alert('Gagal mengimpor file Excel: ' + (err.message || err));
        } finally {
            input.value = '';
        }
    };

    reader.readAsArrayBuffer(file);
}

// ============================================================================
// 15. EVENT LISTENERS (DOM READY & FORM SUBMITS)
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
    if (localStorage.getItem('theme') === 'dark') {
        document.documentElement.classList.add('dark');
        const icon = document.querySelector('#themeToggleBtn i');
        if (icon) icon.className = 'fa-solid fa-sun text-lg text-amber-400';
    }

    if (window.innerWidth >= 1024) {
        document.getElementById('sidebar')?.classList.remove('-translate-x-full');
    }

    checkVvipStatus();
    initModernSelects();
    initModernCalendars();
    initModernNotifications(); // <--- Tambahkan baris ini di sini

    // Drag & Drop pada Canvas Crop Foto Profil
    const canvas = document.getElementById('cropCanvas');
    if (canvas) {
        canvas.addEventListener('mousedown', (e) => {
            isDragging = true;
            startX = e.clientX - imageOffsetX;
            startY = e.clientY - imageOffsetY;
        });
        window.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            imageOffsetX = e.clientX - startX;
            imageOffsetY = e.clientY - startY;
            drawCroppedCanvas();
        });
        window.addEventListener('mouseup', () => {
            isDragging = false;
        });
    }

    // Submit Form Profil
    const profileForm = document.getElementById('profileForm');
    if (profileForm) {
        profileForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!currentUser) return;
            try {
                const full_name = document.getElementById('profileFullName').value.trim();
                const phone = document.getElementById('profilePhone').value.trim();
                const job = document.getElementById('profileJob').value.trim();
                const address = document.getElementById('profileAddress').value.trim();
                let avatar_url = userProfileData.avatar_url || '';

                const fileInput = document.getElementById('profileImageFile');
                if (fileInput && fileInput.files && fileInput.files[0]) {
                    const file = fileInput.files[0];
                    const fileName = `${currentUser.id}_${Math.random()}.${file.name.split('.').pop()}`;
                    const { error: uploadError } = await db.storage.from('avatars').upload(fileName, file, { upsert: true });
                    if (uploadError) throw uploadError;

                    const { data: publicUrlData } = db.storage.from('avatars').getPublicUrl(fileName);
                    if (publicUrlData) avatar_url = publicUrlData.publicUrl;
                }

                const payload = { user_id: currentUser.id, full_name, avatar_url, phone, job, address, updated_at: new Date() };
                const { data: existing } = await db.from('profiles').select('id').eq('user_id', currentUser.id).single();
                if (existing) {
                    await db.from('profiles').update(payload).eq('user_id', currentUser.id);
                } else {
                    await db.from('profiles').insert([payload]);
                }

                userProfileData = payload;
                updateHeaderDisplay(full_name, avatar_url);
                document.getElementById('cropContainer').classList.add('hidden');
                await showCustomModal({ title: "Profil Berhasil Diperbarui", message: "Perubahan data profil dan foto Anda telah disimpan." });
            } catch (err) {
                await showCustomModal({ title: "Gagal Menyimpan", message: err.message });
            }
        });
    }

    // Submit Form Kategori
    const categoryForm = document.getElementById('categoryForm');
    if (categoryForm) {
        categoryForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = document.getElementById('newCategoryName').value.trim();
            const type = document.getElementById('newCategoryType').value;
            const { data } = await db.from('categories').insert([{ name, type, user_id: currentUser.id }]).select();
            if (data) {
                categories.push(data[0]);
                document.getElementById('newCategoryName').value = '';
                renderMasterCategories();
                updateCategoryOptions();
                applyFilter();
            }
        });
    }

    // Submit Form Transaksi
    const txForm = document.getElementById('transactionForm');
    if (txForm) {
        txForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!currentUser) return;
            try {
                const type = document.querySelector('input[name="type"]:checked').value;
                const category_id = document.getElementById('category').value;
                const wallet_id = document.getElementById('walletSelect').value || null;
                const amount = parseRupiah(document.getElementById('amount').value);
                const description = document.getElementById('description').value;
                const date = document.getElementById('date').value;
                const txData = { type, category_id, wallet_id, amount, description, date, user_id: currentUser.id };

                if (editingTransactionId) {
                    const oldTx = transactions.find(t => t.id === editingTransactionId);
                    if (oldTx?.wallet_id) {
                        const oldWallet = wallets.find(w => w.id === oldTx.wallet_id);
                        if (oldWallet) {
                            oldWallet.balance += oldTx.type === 'income' ? -Number(oldTx.amount) : Number(oldTx.amount);
                            await db.from('wallets').update({ balance: oldWallet.balance }).eq('id', oldWallet.id);
                        }
                    }
                    if (wallet_id) {
                        const newWallet = wallets.find(w => w.id === wallet_id);
                        if (newWallet) {
                            newWallet.balance += type === 'income' ? amount : -amount;
                            await db.from('wallets').update({ balance: newWallet.balance }).eq('id', wallet_id);
                        }
                    }
                    await db.from('transactions').update(txData).eq('id', editingTransactionId);
                    const idx = transactions.findIndex(t => t.id === editingTransactionId);
                    if (idx !== -1) transactions[idx] = { id: editingTransactionId, ...txData };
                } else {
                    const { data } = await db.from('transactions').insert([txData]).select();
                    if (data) transactions.push(data[0]);
                    if (wallet_id) {
                        const targetWallet = wallets.find(w => w.id === wallet_id);
                        if (targetWallet) {
                            const currentBalance = Number(targetWallet.balance) + (type === 'income' ? amount : -amount);
                            await db.from('wallets').update({ balance: currentBalance }).eq('id', wallet_id);
                            targetWallet.balance = currentBalance;
                        }
                    }
                }

                renderWalletCards();
                updateSpecificWalletOptions();
                applyFilter();
                closeModal();
            } catch (err) {
                await showCustomModal({ title: "Gagal Menyimpan", message: err.message });
            }
        });
    }

    // Submit Form Sedekah
    // Submit Form Sedekah
    const charityForm = document.getElementById('charityForm');
    if (charityForm) {
        charityForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!currentUser) return;
            try {
                const type = document.getElementById('charityType').value;
                const amount = parseRupiah(document.getElementById('charityAmount').value);
                const rawWallet = document.getElementById('charityWalletSelect')?.value || '';
                const wallet_id = (rawWallet === '' || rawWallet === 'null') ? null : rawWallet;
                const todayIso = new Date().toISOString().split('T')[0];

                const { data } = await db.from('charity_records').insert([{
                    type,
                    amount,
                    date: todayIso,
                    user_id: currentUser.id
                }]).select();
                if (data) charityRecords.push(data[0]);

                // Catat sebagai pengeluaran agar Saldo Utama & Dompet ikut berkurang
                const sedekahCat = categories.find(c => c.type === 'expense' && /sedekah|amal|zakat/i.test(c.name || ''))
                    || categories.find(c => c.type === 'expense')
                    || categories[0];

                const { data: txData } = await db.from('transactions').insert([{
                    user_id: currentUser.id,
                    type: 'expense',
                    category_id: sedekahCat ? sedekahCat.id : null,
                    wallet_id,
                    amount,
                    description: `Sedekah: ${type}`,
                    date: todayIso
                }]).select();
                if (txData && txData[0]) transactions.push(txData[0]);

                if (wallet_id) {
                    const targetWallet = wallets.find(w => String(w.id) === String(wallet_id));
                    if (targetWallet) {
                        const newBal = Number(targetWallet.balance || 0) - amount;
                        await db.from('wallets').update({ balance: newBal }).eq('id', wallet_id);
                        targetWallet.balance = newBal;
                    }
                }

                charityForm.reset();
                renderWalletCards();
                updateSpecificWalletOptions();
                renderCharityPage();
                applyFilter();
                await showCustomModal({ title: "Berhasil", message: "Sedekah berhasil dicatat dan saldo telah disesuaikan." });
            } catch (err) {
                await showCustomModal({ title: "Gagal", message: err.message });
            }
        });
    }

    // Submit Form Target Tabungan
    const savingsForm = document.getElementById('savingsForm');
    if (savingsForm) {
        savingsForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!currentUser) return;
            const title = document.getElementById('savingsTitle').value.trim();
            const target_amount = parseRupiah(document.getElementById('savingsTargetAmount').value);
            const { data } = await db.from('savings_goals').insert([{
                title,
                target_amount,
                current_amount: 0,
                user_id: currentUser.id
            }]).select();
            if (data) {
                savingsGoals.push(data[0]);
                savingsForm.reset();
                renderSavingsPage();
            }
        });
    }
});
// ============================================================================
// 16. AUTO-UPGRADE MODERN CUSTOM DROPDOWNS
// ============================================================================
let activeModernMenu = null;
let activeModernTrigger = null;

function closeActiveModernSelect() {
    if (activeModernMenu) {
        activeModernMenu.remove();
        activeModernMenu = null;
    }
    if (activeModernTrigger) {
        activeModernTrigger.classList.remove('is-open');
        activeModernTrigger = null;
    }
}

function syncModernSelectUI(selectEl) {
    if (!selectEl || !selectEl._modernTrigger) return;
    const trigger = selectEl._modernTrigger;
    const labelSpan = trigger.querySelector('.modern-select-label');
    const selectedOpt = selectEl.options[selectEl.selectedIndex];
    if (labelSpan) {
        labelSpan.textContent = selectedOpt ? selectedOpt.textContent : 'Pilih opsi...';
    }
    trigger.classList.toggle('hidden', selectEl.classList.contains('hidden'));
}

function openModernSelectMenu(selectEl, trigger) {
    const isSame = activeModernTrigger === trigger;
    closeActiveModernSelect();
    if (isSame || selectEl.disabled) return;

    const menu = document.createElement('div');
    menu.className = 'modern-select-menu custom-scrollbar';

    Array.from(selectEl.options).forEach((opt, idx) => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = `modern-select-option ${idx === selectEl.selectedIndex ? 'is-selected' : ''}`;
        item.innerHTML = `
            <span class="truncate">${opt.textContent}</span>
            ${idx === selectEl.selectedIndex ? '<i class="fa-solid fa-check text-[11px] shrink-0"></i>' : ''}
        `;

        item.addEventListener('click', (e) => {
            e.stopPropagation();
            if (selectEl.selectedIndex !== idx) {
                selectEl.selectedIndex = idx;
                selectEl.dispatchEvent(new Event('change', { bubbles: true }));
            }
            syncModernSelectUI(selectEl);
            closeActiveModernSelect();
        });

        menu.appendChild(item);
    });

    document.body.appendChild(menu);

    const rect = trigger.getBoundingClientRect();
    const menuWidth = Math.max(rect.width, 165);
    menu.style.width = `${menuWidth}px`;

    const menuHeight = menu.offsetHeight;
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;

    if (spaceBelow < menuHeight && spaceAbove > spaceBelow) {
        menu.style.top = `${Math.max(12, rect.top - menuHeight - 6)}px`;
    } else {
        menu.style.top = `${rect.bottom + 6}px`;
    }

    let leftPos = rect.left;
    if (leftPos + menuWidth > window.innerWidth - 12) {
        leftPos = window.innerWidth - menuWidth - 12;
    }
    menu.style.left = `${Math.max(12, leftPos)}px`;

    trigger.classList.add('is-open');
    activeModernMenu = menu;
    activeModernTrigger = trigger;
}

function upgradeSelectElement(selectEl) {
    if (!selectEl || selectEl.dataset.modernUpgraded === 'true') return;
    selectEl.dataset.modernUpgraded = 'true';
    selectEl.classList.add('modern-select-native');

    const id = selectEl.id || '';
    const isPillPrimary = ['filterMode', 'reportFilterMode', 'statFilterMode'].includes(id);
    const isPillYear = ['filterYear', 'reportFilterYear', 'statFilterYear'].includes(id);

    // Sembunyikan ikon chevron bawaan pada pembungkus relatif agar tidak ganda
    const parent = selectEl.parentElement;
    if (parent && parent.classList.contains('relative')) {
        const oldChevron = parent.querySelector('i.fa-chevron-down');
        if (oldChevron) oldChevron.classList.add('hidden');
    }

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = `modern-select-trigger ${
        isPillPrimary ? 'is-pill-primary' : isPillYear ? 'is-pill-year' : 'is-form'
    }`;
    trigger.innerHTML = `
        <span class="modern-select-label truncate"></span>
        <i class="fa-solid fa-chevron-down modern-select-chevron"></i>
    `;

    trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        openModernSelectMenu(selectEl, trigger);
    });

    selectEl.insertAdjacentElement('afterend', trigger);
    selectEl._modernTrigger = trigger;
    syncModernSelectUI(selectEl);

    // Pantau perubahan dinamis (saat kategori / dompet / tahun diisi ulang via JS)
    const observer = new MutationObserver(() => syncModernSelectUI(selectEl));
    observer.observe(selectEl, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['class', 'disabled']
    });
}

function initModernSelects() {
    // Sinkronisasi otomatis setiap kali properti .value pada <select> diubah lewat JavaScript
    const valDescriptor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    if (valDescriptor && !HTMLSelectElement.prototype._modernHooked) {
        HTMLSelectElement.prototype._modernHooked = true;
        Object.defineProperty(HTMLSelectElement.prototype, 'value', {
            get() {
                return valDescriptor.get.call(this);
            },
            set(newVal) {
                valDescriptor.set.call(this, newVal);
                syncModernSelectUI(this);
            }
        });
    }

    document.querySelectorAll('select').forEach(upgradeSelectElement);

    document.addEventListener('click', closeActiveModernSelect);
    window.addEventListener('resize', closeActiveModernSelect);
    window.addEventListener('scroll', closeActiveModernSelect, true);
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeActiveModernSelect();
    });
    document.addEventListener('reset', (e) => {
        setTimeout(() => {
            e.target?.querySelectorAll?.('select').forEach(syncModernSelectUI);
        }, 0);
    });
}
// ============================================================================
// 17. AUTO-UPGRADE MODERN CUSTOM CALENDAR & MONTH PICKER
// ============================================================================
const ID_MONTHS_FULL = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const ID_MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
const ID_DAYS_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

let activeModernDateMenu = null;
let activeModernDateTrigger = null;

function closeActiveModernDate() {
    if (activeModernDateMenu) {
        activeModernDateMenu.remove();
        activeModernDateMenu = null;
    }
    if (activeModernDateTrigger) {
        activeModernDateTrigger.classList.remove('is-open');
        activeModernDateTrigger = null;
    }
}

function formatIndonesianDateLabel(inputEl) {
    const val = inputEl.value;
    if (inputEl.type === 'month') {
        if (!val || !val.includes('-')) return 'Pilih Bulan';
        const [y, m] = val.split('-').map(Number);
        return `${ID_MONTHS_FULL[m - 1] || ''} ${y}`;
    } else {
        if (!val || !val.includes('-')) return 'Pilih Tanggal';
        const [y, m, d] = val.split('-').map(Number);
        const dt = new Date(y, m - 1, d);
        return `${ID_DAYS_SHORT[dt.getDay()]}, ${d} ${ID_MONTHS_SHORT[m - 1]} ${y}`;
    }
}

function syncModernDateUI(inputEl) {
    if (!inputEl || !inputEl._modernDateTrigger) return;
    const trigger = inputEl._modernDateTrigger;
    const labelSpan = trigger.querySelector('.modern-date-label');
    if (labelSpan) {
        labelSpan.textContent = formatIndonesianDateLabel(inputEl);
    }
    trigger.classList.toggle('hidden', inputEl.classList.contains('hidden'));
}

function positionModernPopup(menu, trigger) {
    const rect = trigger.getBoundingClientRect();
    const isMobile = window.innerWidth <= 640;

    if (isMobile) {
        menu.style.left = '12px';
        menu.style.right = '12px';
        menu.style.width = `${window.innerWidth - 24}px`;
    } else {
        const menuWidth = menu.offsetWidth;
        let leftPos = rect.left;
        if (leftPos + menuWidth > window.innerWidth - 12) {
            leftPos = window.innerWidth - menuWidth - 12;
        }
        menu.style.left = `${Math.max(12, leftPos)}px`;
        menu.style.right = 'auto';
    }

    const menuHeight = Math.min(menu.offsetHeight || 280, window.innerHeight * 0.65);
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;

    if (spaceBelow < menuHeight && spaceAbove > spaceBelow) {
        menu.style.top = `${Math.max(12, rect.top - menuHeight - 6)}px`;
    } else {
        menu.style.top = `${Math.max(12, Math.min(window.innerHeight - menuHeight - 12, rect.bottom + 6))}px`;
    }
}

function openModernDateMenu(inputEl, trigger) {
    const isSame = activeModernDateTrigger === trigger;
    if (typeof closeActiveModernSelect === 'function') closeActiveModernSelect();
    closeActiveModernDate();
    if (isSame || inputEl.disabled) return;

    const now = new Date();
    const currentYearNow = now.getFullYear();
    const currentMonthNow = now.getMonth();
    const currentDayNow = now.getDate();

    let viewYear = currentYearNow;
    let viewMonth = currentMonthNow;

    if (inputEl.value && inputEl.value.includes('-')) {
        const parts = inputEl.value.split('-').map(Number);
        viewYear = parts[0] || currentYearNow;
        viewMonth = (parts[1] ? parts[1] - 1 : currentMonthNow);
    }

    const menu = document.createElement('div');
    menu.className = 'modern-date-menu';
    menu.addEventListener('click', (e) => e.stopPropagation());

    const commitValue = (newVal) => {
        inputEl.value = newVal;
        inputEl.dispatchEvent(new Event('change', { bubbles: true }));
        syncModernDateUI(inputEl);
        closeActiveModernDate();
    };

    const renderMonthPicker = () => {
        const [selYear, selMonth] = (inputEl.value || '').split('-').map(Number);
        menu.innerHTML = `
            <div class="modern-cal-header">
                <button type="button" class="modern-cal-nav" data-nav="-1"><i class="fa-solid fa-chevron-left"></i></button>
                <span class="modern-cal-title">${viewYear}</span>
                <button type="button" class="modern-cal-nav" data-nav="1"><i class="fa-solid fa-chevron-right"></i></button>
            </div>
            <div class="modern-month-grid">
                ${ID_MONTHS_SHORT.map((mName, idx) => {
                    const isSelected = selYear === viewYear && selMonth === idx + 1;
                    const isToday = currentYearNow === viewYear && currentMonthNow === idx;
                    return `<button type="button" data-month="${idx + 1}" class="modern-month-cell ${isSelected ? 'is-selected' : ''} ${isToday ? 'is-today' : ''}">${mName}</button>`;
                }).join('')}
            </div>
            <div class="modern-cal-footer">
                <button type="button" class="modern-cal-today-btn" data-today="1">Bulan Ini</button>
            </div>
        `;

        menu.querySelector('[data-nav="-1"]').onclick = () => { viewYear--; renderMonthPicker(); };
        menu.querySelector('[data-nav="1"]').onclick = () => { viewYear++; renderMonthPicker(); };
        menu.querySelectorAll('[data-month]').forEach(btn => {
            btn.onclick = () => commitValue(`${viewYear}-${String(btn.dataset.month).padStart(2, '0')}`);
        });
        menu.querySelector('[data-today]').onclick = () => {
            commitValue(`${currentYearNow}-${String(currentMonthNow + 1).padStart(2, '0')}`);
        };
    };

    const renderDayPicker = () => {
        const [selYear, selMonth, selDay] = (inputEl.value || '').split('-').map(Number);
        const firstDayWeekday = new Date(viewYear, viewMonth, 1).getDay();
        const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
        const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

        let cellsHtml = '';

        // Sisa hari bulan sebelumnya
        for (let i = firstDayWeekday - 1; i >= 0; i--) {
            const d = prevMonthDays - i;
            const prevM = viewMonth === 0 ? 12 : viewMonth;
            const prevY = viewMonth === 0 ? viewYear - 1 : viewYear;
            cellsHtml += `<button type="button" data-date="${prevY}-${String(prevM).padStart(2, '0')}-${String(d).padStart(2, '0')}" class="modern-day-cell is-muted">${d}</button>`;
        }

        // Hari pada bulan aktif
        for (let d = 1; d <= daysInMonth; d++) {
            const isSelected = selYear === viewYear && selMonth === viewMonth + 1 && selDay === d;
            const isToday = currentYearNow === viewYear && currentMonthNow === viewMonth && currentDayNow === d;
            const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            cellsHtml += `<button type="button" data-date="${iso}" class="modern-day-cell ${isSelected ? 'is-selected' : ''} ${isToday ? 'is-today' : ''}">${d}</button>`;
        }

        // Pengisi awal bulan berikutnya
        const totalCells = firstDayWeekday + daysInMonth;
        const trailing = (7 - (totalCells % 7)) % 7;
        for (let d = 1; d <= trailing; d++) {
            const nextM = viewMonth === 11 ? 1 : viewMonth + 2;
            const nextY = viewMonth === 11 ? viewYear + 1 : viewYear;
            cellsHtml += `<button type="button" data-date="${nextY}-${String(nextM).padStart(2, '0')}-${String(d).padStart(2, '0')}" class="modern-day-cell is-muted">${d}</button>`;
        }

        menu.innerHTML = `
            <div class="modern-cal-header">
                <button type="button" class="modern-cal-nav" data-nav="-1"><i class="fa-solid fa-chevron-left"></i></button>
                <span class="modern-cal-title">${ID_MONTHS_FULL[viewMonth]} ${viewYear}</span>
                <button type="button" class="modern-cal-nav" data-nav="1"><i class="fa-solid fa-chevron-right"></i></button>
            </div>
            <div class="modern-weekdays">
                ${ID_DAYS_SHORT.map(day => `<span>${day}</span>`).join('')}
            </div>
            <div class="modern-days-grid">
                ${cellsHtml}
            </div>
            <div class="modern-cal-footer">
                <button type="button" class="modern-cal-today-btn" data-today="1">Hari Ini</button>
            </div>
        `;

        menu.querySelector('[data-nav="-1"]').onclick = () => {
            viewMonth--;
            if (viewMonth < 0) { viewMonth = 11; viewYear--; }
            renderDayPicker();
        };
        menu.querySelector('[data-nav="1"]').onclick = () => {
            viewMonth++;
            if (viewMonth > 11) { viewMonth = 0; viewYear++; }
            renderDayPicker();
        };
        menu.querySelectorAll('[data-date]').forEach(btn => {
            btn.onclick = () => commitValue(btn.dataset.date);
        });
        menu.querySelector('[data-today]').onclick = () => {
            commitValue(`${currentYearNow}-${String(currentMonthNow + 1).padStart(2, '0')}-${String(currentDayNow).padStart(2, '0')}`);
        };
    };

    if (inputEl.type === 'month') renderMonthPicker();
    else renderDayPicker();

    document.body.appendChild(menu);
    positionModernPopup(menu, trigger);

    trigger.classList.add('is-open');
    activeModernDateMenu = menu;
    activeModernDateTrigger = trigger;
}

function upgradeDateInputElement(inputEl) {
    if (!inputEl || inputEl.dataset.modernDateUpgraded === 'true') return;
    inputEl.dataset.modernDateUpgraded = 'true';
    inputEl.classList.add('modern-date-native');

    const isMonth = inputEl.type === 'month';
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = `modern-date-trigger ${isMonth ? 'is-month-pill' : 'is-date-form'}`;
    trigger.innerHTML = `
        <span class="flex items-center gap-2 truncate">
            <i class="fa-regular fa-calendar modern-date-icon"></i>
            <span class="modern-date-label truncate"></span>
        </span>
        <i class="fa-solid fa-chevron-down modern-select-chevron"></i>
    `;

    trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        openModernDateMenu(inputEl, trigger);
    });

    inputEl.insertAdjacentElement('afterend', trigger);
    inputEl._modernDateTrigger = trigger;
    syncModernDateUI(inputEl);

    const observer = new MutationObserver(() => syncModernDateUI(inputEl));
    observer.observe(inputEl, {
        attributes: true,
        attributeFilter: ['class', 'disabled', 'value']
    });
}

function initModernCalendars() {
    if (!HTMLInputElement.prototype._modernDateHooked) {
        HTMLInputElement.prototype._modernDateHooked = true;

        const valDesc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
        if (valDesc) {
            Object.defineProperty(HTMLInputElement.prototype, 'value', {
                get() { return valDesc.get.call(this); },
                set(newVal) {
                    valDesc.set.call(this, newVal);
                    if (this._modernDateTrigger) syncModernDateUI(this);
                }
            });
        }

        const dateDesc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'valueAsDate');
        if (dateDesc) {
            Object.defineProperty(HTMLInputElement.prototype, 'valueAsDate', {
                get() { return dateDesc.get.call(this); },
                set(newDate) {
                    dateDesc.set.call(this, newDate);
                    if (this._modernDateTrigger) syncModernDateUI(this);
                }
            });
        }
    }

    document.querySelectorAll('input[type="month"], input[type="date"]').forEach(upgradeDateInputElement);

    document.addEventListener('click', closeActiveModernDate);
    window.addEventListener('resize', closeActiveModernDate);
    window.addEventListener('scroll', (e) => {
        if (activeModernDateMenu && activeModernDateMenu.contains(e.target)) return;
        closeActiveModernDate();
    }, true);
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeActiveModernDate();
    });
    document.addEventListener('reset', (e) => {
        setTimeout(() => {
            e.target?.querySelectorAll?.('input[type="month"], input[type="date"]').forEach(syncModernDateUI);
        }, 0);
    });
}
// ============================================================================
// 18. AUTO-UPGRADE MODERN FLOATING TOAST NOTIFICATIONS
// ============================================================================
function detectToastMeta(message) {
    const lower = String(message || '').toLowerCase();

    if (/(berhasil|sukses|tersimpan|selamat datang|terkirim|selesai|diperbarui|dihapus|aktif)/.test(lower)) {
        return { type: 'success', title: 'Berhasil', icon: 'fa-circle-check' };
    }
    if (/(gagal|salah|error|tidak valid|kesalahan|ditolak)/.test(lower)) {
        return { type: 'error', title: 'Terjadi Kesalahan', icon: 'fa-circle-xmark' };
    }
    if (/(harap|wajib|minimal|kosong|belum|sudah terdaftar|peringatan|perhatian|kurang)/.test(lower)) {
        return { type: 'warning', title: 'Perhatian', icon: 'fa-triangle-exclamation' };
    }
    return { type: 'info', title: 'Informasi', icon: 'fa-circle-info' };
}

function showToast(message, customType = 'auto', customTitle = null) {
    let container = document.getElementById('modernToastContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'modernToastContainer';
        container.className = 'modern-toast-container';
        document.body.appendChild(container);
    }

    const detected = detectToastMeta(message);
    const type = customType === 'auto' ? detected.type : customType;
    const title = customTitle || detected.title;
    const iconMap = {
        success: 'fa-circle-check',
        error: 'fa-circle-xmark',
        warning: 'fa-triangle-exclamation',
        info: 'fa-circle-info'
    };

    const textStr = String(message || '');
    const duration = Math.min(7500, Math.max(4200, textStr.length * 48));

    const toast = document.createElement('div');
    toast.className = `modern-toast is-${type}`;
    toast.innerHTML = `
        <div class="modern-toast-icon">
            <i class="fa-solid ${iconMap[type] || detected.icon}"></i>
        </div>
        <div class="modern-toast-body">
            <div class="modern-toast-title">${title}</div>
            <div class="modern-toast-msg">${textStr.replace(/\n/g, '<br>')}</div>
        </div>
        <button type="button" class="modern-toast-close" aria-label="Tutup">
            <i class="fa-solid fa-xmark"></i>
        </button>
        <div class="modern-toast-progress" style="animation-duration: ${duration}ms"></div>
    `;

    let remaining = duration;
    let startTime = Date.now();
    let timerId = null;

    const removeToast = () => {
        if (toast.dataset.closing === 'true') return;
        toast.dataset.closing = 'true';
        clearTimeout(timerId);
        toast.classList.add('is-hiding');
        setTimeout(() => toast.remove(), 220);
    };

    const startTimer = () => {
        startTime = Date.now();
        timerId = setTimeout(removeToast, remaining);
    };

    toast.addEventListener('mouseenter', () => {
        clearTimeout(timerId);
        remaining -= Date.now() - startTime;
    });

    toast.addEventListener('mouseleave', () => {
        if (remaining > 0) startTimer();
    });

    toast.querySelector('.modern-toast-close').addEventListener('click', removeToast);

    container.appendChild(toast);
    startTimer();
}

function initModernNotifications() {
    if (window._modernAlertHooked) return;
    window._modernAlertHooked = true;
    window.alert = function(message) {
        showToast(message, 'auto');
    };
}
// Sinkronisasi status aktif pada Navigasi Bawah HP
function updateMobileBottomNavState() {
    const pages = ['home', 'category', 'report', 'masterCategory', 'debt', 'savings', 'charity', 'profile'];
    let activePage = 'home';

    for (const p of pages) {
        const el = document.getElementById(`page-${p}`);
        if (el && !el.classList.contains('hidden')) {
            activePage = p;
            break;
        }
    }

    const isVvip = document.body.classList.contains('vvip-mode');
    const activeClasses = isVvip
        ? ['text-amber-500', 'dark:text-amber-400', 'bg-amber-500/10']
        : ['text-theme-600', 'dark:text-theme-400', 'bg-theme-500/10'];
    const inactiveClasses = ['text-slate-400', 'hover:text-slate-600', 'dark:hover:text-slate-200'];

    document.querySelectorAll('#mobileBottomNav [data-mobile-nav]').forEach(btn => {
        const target = btn.getAttribute('data-mobile-nav');
        const isCurrent = target === activePage || (target === 'menu' && !['home', 'category', 'report'].includes(activePage));

        btn.classList.remove('text-amber-500', 'dark:text-amber-400', 'bg-amber-500/10', 'text-theme-600', 'dark:text-theme-400', 'bg-theme-500/10', ...inactiveClasses);
        if (isCurrent) {
            btn.classList.add(...activeClasses);
        } else {
            btn.classList.add(...inactiveClasses);
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    updateMobileBottomNavState();
    const observer = new MutationObserver(updateMobileBottomNavState);
    document.querySelectorAll('[id^="page-"]').forEach(pageEl => {
        observer.observe(pageEl, { attributes: true, attributeFilter: ['class'] });
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
});