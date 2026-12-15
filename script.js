const SHEET_API_URL = "https://script.google.com/macros/s/AKfycbzc3GOzPcPO-aK_SoTmMx_uRT-FaYeHWXbcTQ92tc1ot_g8LXNzVmHG3p82Kv-ioWiHXA/exec";
const CART_STORAGE_KEY = "wearwell_cart_v1";
const LAST_ORDER_KEY = "wearwell_last_order_id";

let allProducts = [];
let cart = [];
let selectedSize = "";
let currentProduct = null;

function loadCartFromStorage() {
    try {
        const saved = localStorage.getItem(CART_STORAGE_KEY);
        cart = saved ? JSON.parse(saved) : [];
        if (!Array.isArray(cart)) cart = [];
    } catch (e) {
        cart = [];
    }
}

function saveCartToStorage() {
    try {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch (e) {
        console.warn("Unable to save cart:", e);
    }
}

function getImageList(imageField) {
    if (!imageField) return ["images/coord-set.png"];
    return String(imageField)
        .split(',')
        .map(url => url.trim())
        .filter(url => url.length > 0);
}

window.onload = async function() {
    loadCartFromStorage();
    updateCartCount();

    try {
        const response = await fetch(SHEET_API_URL);
        allProducts = await response.json();
        renderAllSections();
    } catch (error) {
        console.error("Error loading products:", error);
        document.getElementById('grid-bestsellers').innerHTML = "<p>Unable to load products. Check Sheet URL.</p>";
    }
};

function renderAllSections() {
    const categories = ['coord-sets', 'crop-tops', 'bags', 'bottoms', 'kurtis', 'men-fashion'];

    const bestsellers = allProducts.filter(p => String(p.bestseller).toLowerCase() === 'yes');
    displayProducts(bestsellers, 'grid-bestsellers');

    categories.forEach(cat => {
        const filtered = allProducts.filter(p => String(p.category).toLowerCase().trim() === cat);
        displayProducts(filtered, 'grid-' + cat);
    });
}

function displayProducts(productsList, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (productsList.length === 0) {
        container.innerHTML = "<p style='grid-column: 1/-1; opacity: 0.7;'>New collection coming soon!</p>";
        return;
    }

    container.innerHTML = productsList.map(product => {
        const imgs = getImageList(product.image);
        const firstImg = imgs[0];
        return `
            <div class="product-card" onclick="openProductView('${product.id}')">
                <div class="product-img">
                    ${product.tag ? `<span class="tag">${product.tag}</span>` : ''}
                    <img src="${firstImg}" alt="${product.name}">
                </div>
                <div class="product-info">
                    <div>
                        <h3>${product.name}</h3>
                        <div class="rating">★★★★★ <span>(${product.rating || '4.8'})</span></div>
                    </div>
                    <div class="price-row">
                        <span class="price">₹${product.price}</span>
                        <button class="add-cart-btn" onclick="event.stopPropagation(); openProductView('${product.id}')">View</button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function openProductView(productId) {
    currentProduct = allProducts.find(p => String(p.id) === String(productId));
    if (!currentProduct) return;

    const searchBar = document.getElementById('searchBar');
    if (searchBar) searchBar.classList.remove('active');

    document.getElementById('mainStorefront').style.display = 'none';
    const pdpView = document.getElementById('productDetailView');
    pdpView.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const imgs = getImageList(currentProduct.image);
    const gallery = document.getElementById('pdpGallery');
    gallery.innerHTML = imgs.map(url => `<img src="${url}" alt="${currentProduct.name}">`).join('');
    gallery.scrollLeft = 0;

    document.getElementById('pdpCategoryLabel').innerText = String(currentProduct.category || 'COLLECTION').toUpperCase();
    document.getElementById('pdpTag').innerText = currentProduct.tag || 'WearWell';
    document.getElementById('pdpTitle').innerText = currentProduct.name;
    document.getElementById('pdpRating').innerText = `★★★★★ (${currentProduct.rating || '4.8'})`;
    document.getElementById('pdpPrice').innerText = `₹${currentProduct.price}`;
    document.getElementById('pdpDesc').innerText = currentProduct.description || 'Premium quality fabric crafted for all-day comfort.';
    document.getElementById('ratingMsg').innerText = "";
    document.querySelectorAll('#starInput span').forEach(s => s.classList.remove('active'));

    const sizesArray = (currentProduct.sizes || "S, M, L, XL").split(',').map(s => s.trim());
    selectedSize = sizesArray[0];

    const sizeContainer = document.getElementById('pdpSizes');
    sizeContainer.innerHTML = sizesArray.map((size, index) => `
        <button class="size-btn ${index === 0 ? 'selected' : ''}" onclick="selectSize(this, '${size}')">${size}</button>
    `).join('');

    document.getElementById('pdpAddCart').onclick = () => {
        addToCart(currentProduct, selectedSize);
    };

    document.getElementById('pdpBuyNow').onclick = () => {
        addToCart(currentProduct, selectedSize, false);
        openCart();
    };

    const otherProducts = allProducts.filter(p => String(p.id) !== String(currentProduct.id));
    displayProducts(otherProducts, 'pdpMoreProducts');
}

function closeProductView() {
    document.getElementById('productDetailView').classList.remove('active');
    document.getElementById('mainStorefront').style.display = 'block';
}

function selectSize(btn, size) {
    selectedSize = size;
    document.querySelectorAll('.size-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
}

function submitRating(stars) {
    const starSpans = document.querySelectorAll('#starInput span');
    starSpans.forEach((s, idx) => {
        s.classList.toggle('active', idx < stars);
    });
    document.getElementById('ratingMsg').innerText = `Thank you! You rated this ${stars}/5 ⭐`;
}

function addToCart(product, size, showAlert = true) {
    const unitPrice = Number(product.price) || 0;
    const existingIndex = cart.findIndex(
        item => String(item.id) === String(product.id) && String(item.size) === String(size)
    );

    if (existingIndex > -1) {
        cart[existingIndex].qty += 1;
    } else {
        cart.push({
            id: product.id,
            name: product.name,
            size: size,
            price: unitPrice,
            qty: 1
        });
    }

    saveCartToStorage();
    updateCartCount();
    if (showAlert) {
        alert(`${product.name} (Size: ${size}) added to cart! 🛍️`);
    }
}

function updateCartCount() {
    const totalQty = cart.reduce((sum, item) => sum + (Number(item.qty) || 1), 0);
    document.querySelector('.cart-count').innerText = `(${totalQty})`;
}

function openCart() {
    const list = document.getElementById('cartItemsList');
    let total = 0;

    if (cart.length === 0) {
        list.innerHTML = "<p>Your cart is empty.</p>";
    } else {
        list.innerHTML = cart.map((item, index) => {
            const qty = Number(item.qty) || 1;
            const lineTotal = item.price * qty;
            total += lineTotal;
            return `
                <div class="cart-item">
                    <div>
                        <span>${item.name} <strong>(${item.size})</strong></span><br>
                        <small style="color: var(--text-muted);">₹${item.price} each</small>
                    </div>
                    <div style="display: flex; align-items: center; gap: 6px;">
                        <button type="button" onclick="changeQty(${index}, -1)" style="padding: 2px 8px; cursor: pointer;">-</button>
                        <strong>${qty}</strong>
                        <button type="button" onclick="changeQty(${index}, 1)" style="padding: 2px 8px; cursor: pointer;">+</button>
                        <span style="min-width: 56px; text-align: right;">₹${lineTotal}</span>
                        <i class="fa-solid fa-trash" style="color:red; cursor:pointer; margin-left:4px;" onclick="removeFromCart(${index})"></i>
                    </div>
                </div>
            `;
        }).join('');
    }

    document.getElementById('cartTotal').innerText = `Total: ₹${total}`;
    document.getElementById('cartModal').classList.add('active');
}

function changeQty(index, delta) {
    if (!cart[index]) return;
    const nextQty = (Number(cart[index].qty) || 1) + delta;
    if (nextQty <= 0) {
        cart.splice(index, 1);
    } else {
        cart[index].qty = nextQty;
    }
    saveCartToStorage();
    updateCartCount();
    openCart();
}

function removeFromCart(index) {
    cart.splice(index, 1);
    saveCartToStorage();
    updateCartCount();
    openCart();
}

function closeCart() {
    document.getElementById('cartModal').classList.remove('active');
}

async function placeOrder(event) {
    event.preventDefault();
    if (cart.length === 0) {
        alert("Please add products to your cart before placing an order!");
        return;
    }

    const btn = document.getElementById('submitOrderBtn');
    btn.innerText = "Placing Order...";
    btn.disabled = true;

    const uniqueOrderId = "WW-" + Math.floor(10000 + Math.random() * 90000);
    const itemsSummary = cart.map(i => `${i.name} (${i.size}) x${i.qty || 1}`).join(', ');
    const grandTotal = cart.reduce((sum, i) => sum + (Number(i.price) * (Number(i.qty) || 1)), 0);

    const orderData = {
        orderId: uniqueOrderId,
        name: document.getElementById('custName').value.trim(),
        phone: document.getElementById('custPhone').value.trim(),
        address: document.getElementById('custAddress').value.trim(),
        items: itemsSummary,
        total: grandTotal
    };

    try {
        const res = await fetch(SHEET_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(orderData)
        });
        const result = await res.json();

        if (result.result !== "success") {
            throw new Error("Order save failed");
        }

        try {
            localStorage.setItem(LAST_ORDER_KEY, uniqueOrderId);
        } catch (e) {}

        cart = [];
        saveCartToStorage();
        updateCartCount();
        document.getElementById('orderForm').reset();
        closeCart();

        document.getElementById('generatedOrderId').innerText = uniqueOrderId;
        document.getElementById('orderSuccessModal').classList.add('active');
    } catch (error) {
        console.error("Order error:", error);
        alert("There was an issue placing your order. Please try again.");
    } finally {
        btn.innerText = "Confirm Order";
        btn.disabled = false;
    }
}

function closeOrderSuccess() {
    document.getElementById('orderSuccessModal').classList.remove('active');
}

function copyOrderId() {
    const idText = document.getElementById('generatedOrderId').innerText;
    navigator.clipboard.writeText(idText);
    alert("Order ID copied: " + idText);
}

function openTrackModal() {
    document.getElementById('trackResultArea').innerHTML = "";
    const inputEl = document.getElementById('trackOrderInput');
    let savedId = "";
    try {
        savedId = localStorage.getItem(LAST_ORDER_KEY) || "";
    } catch (e) {}
    inputEl.value = savedId;
    document.getElementById('trackOrderModal').classList.add('active');
}

function closeTrackModal() {
    document.getElementById('trackOrderModal').classList.remove('active');
}

async function trackOrderStatus() {
    const orderId = document.getElementById('trackOrderInput').value.trim().toUpperCase();
    const resultArea = document.getElementById('trackResultArea');

    if (!orderId) {
        resultArea.innerHTML = "<p style='color:red; font-size:13px;'>Please enter your Order ID.</p>";
        return;
    }

    resultArea.innerHTML = "<p style='font-size:13px;'>Checking order status...</p>";

    try {
        const res = await fetch(`${SHEET_API_URL}?action=track&orderId=${encodeURIComponent(orderId)}`);
        const data = await res.json();

        if (!data.found) {
            resultArea.innerHTML = "<p style='color:red; font-size:13px;'>Order ID not found. Please check and try again.</p>";
            return;
        }

        const statuses = ["Order Placed", "Packed", "Shipped", "Delivered"];
        const currentIndex = statuses.findIndex(s => s.toLowerCase() === String(data.status).trim().toLowerCase());
        const activeStep = currentIndex === -1 ? 0 : currentIndex;

        resultArea.innerHTML = `
            <div class="track-card">
                <p style="font-size:13px;"><strong>Order ID:</strong> ${data.orderId}</p>
                <p style="font-size:13px;"><strong>Customer:</strong> ${data.name}</p>
                <p style="font-size:13px;"><strong>Items:</strong> ${data.items}</p>
                <p style="font-size:13px;"><strong>Total:</strong> ₹${data.total}</p>

                <div class="track-steps">
                    ${statuses.map((step, idx) => `
                        <div class="track-step ${idx <= activeStep ? 'done' : ''}">
                            <div class="step-dot">${idx <= activeStep ? '✓' : idx + 1}</div>
                            <span>${step}</span>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    } catch (err) {
        resultArea.innerHTML = "<p style='color:red; font-size:13px;'>Unable to fetch status right now. Try again.</p>";
    }
}

function toggleSearch() {
    const bar = document.getElementById('searchBar');
    bar.classList.toggle('active');
    if (bar.classList.contains('active')) {
        document.getElementById('searchInput').focus();
    }
}

function searchProducts() {
    const query = document.getElementById('searchInput').value.toLowerCase();
    const resultSection = document.getElementById('search-results-section');
    closeProductView();

    if (query.trim() === "") {
        resultSection.style.display = "none";
        return;
    }

    resultSection.style.display = "block";
    const matches = allProducts.filter(p =>
        String(p.name).toLowerCase().includes(query) ||
        String(p.category).toLowerCase().includes(query)
    );
    displayProducts(matches, 'grid-search');
}

function toggleMobileMenu() {
    document.getElementById('navLinks').classList.toggle('active');
}

function closeMobileMenu() {
    const nav = document.getElementById('navLinks');
    if (nav) nav.classList.remove('active');
}

const policiesData = {
    privacy: {
        title: "Privacy Policy",
        text: "WearWell Studio, operated by Joshwa Manjaly Shaju, respects your privacy. Customer details such as name, phone number, and delivery address are collected solely to process and deliver orders. Contact msjoshwa@gmail.com or +91 79029 49051 for any privacy requests."
    },
    terms: {
        title: "Terms & Conditions",
        text: "By accessing and placing an order on WearWell Studio, you agree to provide accurate shipping and contact information. Product colors may slightly vary due to lighting and screen settings. Operated by Joshwa Manjaly Shaju."
    },
    refund: {
        title: "Refund & Return Policy",
        text: "If you receive a damaged, defective, or incorrect item, please contact us within 48 hours of delivery via email (msjoshwa@gmail.com) or phone/WhatsApp (+91 79029 49051) with photos/unboxing video for resolution."
    },
    shipping: {
        title: "Shipping Policy",
        text: "We offer free shipping on prepaid orders as announced on the store. Orders are dispatched promptly to the address provided at checkout; delivery timelines depend on courier serviceability."
    }
};

function openPolicyModal(type) {
    const policy = policiesData[type];
    if (!policy) return;
    document.getElementById('policyTitle').innerText = policy.title;
    document.getElementById('policyText').innerText = policy.text;
    document.getElementById('policyModal').classList.add('active');
}

function closePolicyModal() {
    document.getElementById('policyModal').classList.remove('active');
}

async function subscribeUpdates(event) {
    event.preventDefault();
    const emailInput = document.getElementById('communityEmail');
    const submitBtn = event.target.querySelector('button');
    if (!emailInput || !emailInput.value.trim()) return;

    const emailVal = emailInput.value.trim();
    submitBtn.innerText = "Subscribing...";
    submitBtn.disabled = true;

    try {
        await fetch(SHEET_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({
                action: "subscribe",
                email: emailVal
            })
        });

        alert("Thank you for subscribing to WearWell Studio updates!");
        emailInput.value = "";
    } catch (error) {
        alert("There was an issue subscribing. Please try again.");
    } finally {
        submitBtn.innerHTML = "Subscribe &rarr;";
        submitBtn.disabled = false;
    }
}