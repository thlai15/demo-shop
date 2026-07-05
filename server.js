'use strict'

const express = require('express')
const session = require('express-session')
const path = require('path')
const products = require('./data/products')

const app = express()
const VERSION = process.env.SHOP_VERSION || '1'
const PORT = process.env.PORT || 5000

app.set('view engine', 'ejs')
app.set('views', path.join(__dirname, 'views', `v${VERSION}`))
app.use(express.static(path.join(__dirname, 'public')))
app.use(express.urlencoded({ extended: true }))
app.use(session({ secret: 'demo-shop-pliant', resave: false, saveUninitialized: true }))

// ── cart helpers ──────────────────────────────────────────────────────────────

function getCart(req) {
  if (!req.session.cart) req.session.cart = {}
  return req.session.cart
}

function getCartItems(req) {
  const cart = getCart(req)
  return Object.entries(cart).map(([id, qty]) => {
    const p = products.find(p => p.id === parseInt(id))
    if (!p) return null
    return { ...p, quantity: qty, lineTotal: +(p.price * qty).toFixed(2) }
  }).filter(Boolean)
}

function getCartCount(req) {
  return Object.values(getCart(req)).reduce((s, q) => s + q, 0)
}

function getCartSubtotal(req) {
  return getCartItems(req).reduce((s, i) => s + i.lineTotal, 0).toFixed(2)
}

// ── routes ────────────────────────────────────────────────────────────────────

app.get('/', (req, res) => {
  res.render('home', {
    title: 'Demo Shop — Home',
    featured: products.slice(0, 4),
    newArrivals: products.slice(4, 8),
    cartCount: getCartCount(req),
  })
})

app.get('/search', (req, res) => {
  const q = (req.query.q || '').toLowerCase().trim()
  const results = q
    ? products.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.tags.some(t => t.includes(q))
      )
    : products
  res.render('search', {
    title: q ? `Results for "${req.query.q}"` : 'All Products',
    query: req.query.q || '',
    results,
    cartCount: getCartCount(req),
    added: req.query.added || null,
    addedName: req.query.addedName || '',
  })
})

app.get('/product/:id', (req, res) => {
  const product = products.find(p => p.id === parseInt(req.params.id))
  if (!product) return res.redirect('/')
  const related = products.filter(p => p.category === product.category && p.id !== product.id).slice(0, 3)
  res.render('product', {
    title: product.name,
    product,
    related,
    cartCount: getCartCount(req),
    added: req.query.added || null,
  })
})

app.post('/cart/add', (req, res) => {
  const id = parseInt(req.body.productId)
  const qty = Math.max(1, parseInt(req.body.quantity) || 1)
  const cart = getCart(req)
  cart[id] = (cart[id] || 0) + qty
  const product = products.find(p => p.id === id)
  const back = req.body.returnUrl || '/'
  const sep = back.includes('?') ? '&' : '?'
  res.redirect(`${back}${sep}added=1&addedName=${encodeURIComponent(product?.name || '')}`)
})

app.get('/cart', (req, res) => {
  res.render('cart', {
    title: 'Shopping Cart',
    items: getCartItems(req),
    subtotal: getCartSubtotal(req),
    cartCount: getCartCount(req),
  })
})

app.post('/cart/update', (req, res) => {
  const cart = getCart(req)
  const quantities = req.body.quantities || {}
  Object.entries(quantities).forEach(([id, qty]) => {
    const q = parseInt(qty)
    if (q > 0) cart[id] = q
    else delete cart[id]
  })
  res.redirect('/cart')
})

app.post('/cart/remove', (req, res) => {
  delete getCart(req)[req.body.productId]
  res.redirect('/cart')
})

// ── checkout ──────────────────────────────────────────────────────────────────

app.get('/checkout', (req, res) => {
  if (getCartCount(req) === 0) return res.redirect('/cart')
  res.render('checkout-start', { title: 'Checkout', cartCount: getCartCount(req) })
})

app.post('/checkout/guest', (req, res) => {
  req.session.guest = true
  res.redirect('/checkout/billing')
})

app.get('/checkout/billing', (req, res) => {
  res.render('checkout-billing', {
    title: 'Billing Address',
    cartCount: getCartCount(req),
    data: req.session.billing || {},
  })
})

app.post('/checkout/billing', (req, res) => {
  req.session.billing = req.body
  res.redirect('/checkout/shipping')
})

app.get('/checkout/shipping', (req, res) => {
  res.render('checkout-shipping', {
    title: 'Shipping Address',
    cartCount: getCartCount(req),
    billing: req.session.billing || {},
  })
})

app.post('/checkout/shipping', (req, res) => {
  res.redirect('/checkout/shipping-method')
})

app.get('/checkout/shipping-method', (req, res) => {
  res.render('checkout-shipping-method', {
    title: 'Shipping Method',
    cartCount: getCartCount(req),
  })
})

app.post('/checkout/shipping-method', (req, res) => {
  req.session.shippingMethod = req.body.shippingMethod
  res.redirect('/checkout/payment-method')
})

app.get('/checkout/payment-method', (req, res) => {
  res.render('checkout-payment-method', {
    title: 'Payment Method',
    cartCount: getCartCount(req),
  })
})

app.post('/checkout/payment-method', (req, res) => {
  req.session.paymentMethod = req.body.paymentMethod || 'card'
  res.redirect('/checkout/payment-info')
})

// Test plan stops here (stop: true at step 30)
app.get('/checkout/payment-info', (req, res) => {
  res.render('checkout-payment-info', {
    title: 'Payment Information',
    cartCount: getCartCount(req),
  })
})

// ── start ─────────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`Demo Shop v${VERSION} running at http://localhost:${PORT}`)
})
