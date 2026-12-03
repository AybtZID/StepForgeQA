import { getRecorderBridgeScript } from './recorderBridge.ts';

const BASE_DEMO_STYLES = `
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    background: #F8FAFC;
    color: #0F172A;
    line-height: 1.5;
  }
  .container { max-width: 920px; margin: 0 auto; padding: 24px 20px; }
  .topbar {
    background: #FFFFFF;
    border-bottom: 1px solid #E2E8F0;
    padding: 14px 24px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .brand { font-weight: 700; font-size: 16px; color: #0F172A; }
  .card {
    background: #FFFFFF;
    border: 1px solid #E2E8F0;
    border-radius: 8px;
    padding: 20px;
  }
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 8px 16px;
    font-size: 13px;
    font-weight: 600;
    border-radius: 6px;
    border: 1px solid transparent;
    cursor: pointer;
    transition: background-color 120ms ease, border-color 120ms ease;
  }
  .btn-primary { background: #2563EB; color: #FFFFFF; }
  .btn-primary:hover { background: #1D4ED8; }
  .btn-secondary { background: #FFFFFF; color: #0F172A; border-color: #CBD5E1; }
  .btn-secondary:hover { background: #F1F5F9; }
  .btn-danger { background: #FEF2F2; color: #B91C1C; border-color: #FECACA; }
  .input, .select {
    width: 100%;
    padding: 8px 11px;
    border: 1px solid #CBD5E1;
    border-radius: 6px;
    font-size: 13px;
    color: #0F172A;
    background: #FFFFFF;
  }
  .input:focus, .select:focus {
    outline: 2px solid rgba(37, 99, 235, 0.25);
    border-color: #2563EB;
  }
  label { display: block; font-size: 12px; font-weight: 600; color: #475569; margin-bottom: 5px; }
  .grid { display: grid; gap: 16px; }
  .grid-3 { grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
  .grid-2 { grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); }
  .muted { color: #64748B; font-size: 13px; }
  .alert {
    padding: 10px 14px;
    border-radius: 6px;
    font-size: 13px;
    margin-bottom: 14px;
    border: 1px solid;
  }
  .alert-success { background: #F0FDF4; border-color: #BBF7D0; color: #166534; }
  .alert-error { background: #FEF2F2; border-color: #FECACA; color: #991B1B; }
`;

function wrapDemoPage(title: string, pathUrl: string, bodyHtml: string, scriptCode: string): string {
  const bridge = getRecorderBridgeScript({ initialTargetUrl: pathUrl, isProxy: false });
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <style>${BASE_DEMO_STYLES}</style>
</head>
<body>
  ${bodyHtml}
  <script>${scriptCode}</script>
  ${bridge}
</body>
</html>`;
}

export function renderDemoSite(slug: string): string | null {
  if (slug === 'store') {
    return wrapDemoPage(
      'Northwind Gear — Demo Storefront',
      '/demo/store',
      `
      <header class="topbar">
        <span class="brand" data-testid="store-brand">Northwind Gear</span>
        <div style="display:flex;align-items:center;gap:14px;">
          <span class="muted">Free shipping over $100</span>
          <button type="button" id="toggle-cart-btn" data-testid="cart-button" class="btn btn-secondary">
            Cart (<span id="cart-count">0</span>)
          </button>
        </div>
      </header>
      <main class="container">
        <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:end;margin-bottom:20px;">
          <div style="flex:1;min-width:220px;">
            <label for="search-products">Search Catalog</label>
            <input id="search-products" name="search" class="input" type="text" placeholder="Search keyboard, mouse, monitor..." />
          </div>
          <div style="width:180px;">
            <label for="category-filter">Category</label>
            <select id="category-filter" name="category" class="select">
              <option value="all">All Categories</option>
              <option value="peripherals">Peripherals</option>
              <option value="audio">Audio</option>
              <option value="accessories">Accessories</option>
            </select>
          </div>
        </div>

        <div id="catalog-grid" class="grid grid-3" style="margin-bottom:24px;"></div>

        <section id="checkout-section" class="card" style="display:none;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <h2 style="margin:0;font-size:17px;">Checkout Summary</h2>
            <span id="cart-total-label" data-testid="cart-total" style="font-weight:700;font-size:16px;">$0.00</span>
          </div>
          <div id="cart-items-list" style="margin-bottom:16px;font-size:13px;"></div>
          <div class="grid grid-2" style="margin-bottom:16px;">
            <div>
              <label for="customer-name">Full Name</label>
              <input id="customer-name" name="customerName" class="input" type="text" placeholder="Alex Rivera" />
            </div>
            <div>
              <label for="customer-email">Email Address</label>
              <input id="customer-email" name="customerEmail" class="input" type="email" placeholder="alex@example.com" />
            </div>
            <div>
              <label for="coupon-code">Promo Code (try SAVE10)</label>
              <div style="display:flex;gap:8px;">
                <input id="coupon-code" name="coupon" class="input" type="text" placeholder="SAVE10" />
                <button type="button" id="apply-coupon-btn" class="btn btn-secondary">Apply</button>
              </div>
            </div>
            <div>
              <label for="shipping-method">Shipping Method</label>
              <select id="shipping-method" name="shippingMethod" class="select">
                <option value="standard">Standard Ground ($0)</option>
                <option value="express">Express 2-Day ($15)</option>
              </select>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:16px;">
            <input id="accept-terms" name="acceptTerms" type="checkbox" style="width:16px;height:16px;" />
            <label for="accept-terms" style="margin:0;font-weight:500;">I agree to the order return policy</label>
          </div>
          <div id="checkout-feedback"></div>
          <button type="button" id="place-order-btn" data-testid="place-order" class="btn btn-primary">Place Order</button>
        </section>

        <section id="order-confirmation" class="card" style="display:none;">
          <div class="alert alert-success" data-testid="order-success-banner">
            Order confirmed! Reference <strong id="order-ref">#NW-4821</strong>
          </div>
          <p id="order-summary-text" class="muted" style="margin:0 0 14px 0;"></p>
          <button type="button" id="continue-shopping-btn" class="btn btn-secondary">Start New Order</button>
        </section>
      </main>
      `,
      `
      var PRODUCTS = [
        { id: 'kb-pro', name: 'Tactile Mechanical Keyboard', category: 'peripherals', price: 129 },
        { id: 'mouse-air', name: 'Precision Wireless Mouse', category: 'peripherals', price: 79 },
        { id: 'headset-studio', name: 'Studio Monitor Headphones', category: 'audio', price: 149 },
        { id: 'dock-usb', name: 'Aluminum USB-C Dock', category: 'accessories', price: 89 }
      ];
      var cart = [];
      var discountRate = 0;

      function renderCatalog() {
        var q = document.getElementById('search-products').value.trim().toLowerCase();
        var cat = document.getElementById('category-filter').value;
        var grid = document.getElementById('catalog-grid');
        grid.textContent = '';

        var filtered = PRODUCTS.filter(function(p) {
          var matchesQ = !q || p.name.toLowerCase().includes(q);
          var matchesCat = cat === 'all' || p.category === cat;
          return matchesQ && matchesCat;
        });

        filtered.forEach(function(p) {
          var card = document.createElement('div');
          card.className = 'card';

          var title = document.createElement('div');
          title.style.cssText = 'font-weight:600;font-size:14px;margin-bottom:4px;';
          title.textContent = p.name;

          var meta = document.createElement('div');
          meta.className = 'muted';
          meta.style.marginBottom = '12px';
          meta.textContent = p.category + ' · $' + p.price.toFixed(2);

          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn btn-primary';
          btn.setAttribute('data-testid', 'add-' + p.id);
          btn.textContent = 'Add to Cart';
          btn.onclick = function() {
            cart.push(p);
            updateCartUI();
          };

          card.appendChild(title);
          card.appendChild(meta);
          card.appendChild(btn);
          grid.appendChild(card);
        });
      }

      function updateCartUI() {
        document.getElementById('cart-count').textContent = String(cart.length);
        var list = document.getElementById('cart-items-list');
        list.textContent = '';
        var subtotal = 0;
        cart.forEach(function(item, idx) {
          subtotal += item.price;
          var row = document.createElement('div');
          row.style.cssText = 'display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #F1F5F9;';
          var span = document.createElement('span');
          span.textContent = item.name + ' ($' + item.price + ')';
          var rm = document.createElement('button');
          rm.type = 'button';
          rm.className = 'btn btn-secondary';
          rm.style.padding = '2px 8px';
          rm.textContent = 'Remove';
          rm.onclick = function() {
            cart.splice(idx, 1);
            updateCartUI();
          };
          row.appendChild(span);
          row.appendChild(rm);
          list.appendChild(row);
        });
        var shipping = document.getElementById('shipping-method').value === 'express' ? 15 : 0;
        var total = Math.max(0, subtotal * (1 - discountRate) + (cart.length ? shipping : 0));
        document.getElementById('cart-total-label').textContent = '$' + total.toFixed(2);
      }

      document.getElementById('search-products').addEventListener('input', renderCatalog);
      document.getElementById('category-filter').addEventListener('change', renderCatalog);
      document.getElementById('shipping-method').addEventListener('change', updateCartUI);

      document.getElementById('toggle-cart-btn').addEventListener('click', function() {
        var sec = document.getElementById('checkout-section');
        sec.style.display = sec.style.display === 'none' ? 'block' : 'none';
      });

      document.getElementById('apply-coupon-btn').addEventListener('click', function() {
        var code = document.getElementById('coupon-code').value.trim().toUpperCase();
        var fb = document.getElementById('checkout-feedback');
        fb.textContent = '';
        if (code === 'SAVE10') {
          discountRate = 0.1;
          var msg = document.createElement('div');
          msg.className = 'alert alert-success';
          msg.textContent = 'Promo code SAVE10 applied (10% discount).';
          fb.appendChild(msg);
        } else {
          discountRate = 0;
          var err = document.createElement('div');
          err.className = 'alert alert-error';
          err.textContent = 'Invalid promo code.';
          fb.appendChild(err);
        }
        updateCartUI();
      });

      document.getElementById('place-order-btn').addEventListener('click', function() {
        var name = document.getElementById('customer-name').value.trim();
        var email = document.getElementById('customer-email').value.trim();
        var terms = document.getElementById('accept-terms').checked;
        var fb = document.getElementById('checkout-feedback');
        fb.textContent = '';

        if (!cart.length || !name || !email.includes('@') || !terms) {
          var err = document.createElement('div');
          err.className = 'alert alert-error';
          err.textContent = 'Add at least 1 item, enter valid name/email, and accept return policy.';
          fb.appendChild(err);
          return;
        }
        document.getElementById('checkout-section').style.display = 'none';
        document.getElementById('order-confirmation').style.display = 'block';
        document.getElementById('order-summary-text').textContent =
          'Thank you, ' + name + '. Confirmation sent to ' + email + '. Total charged: ' +
          document.getElementById('cart-total-label').textContent + '.';
      });

      document.getElementById('continue-shopping-btn').addEventListener('click', function() {
        cart = [];
        discountRate = 0;
        document.getElementById('order-confirmation').style.display = 'none';
        document.getElementById('customer-name').value = '';
        document.getElementById('customer-email').value = '';
        document.getElementById('coupon-code').value = '';
        document.getElementById('accept-terms').checked = false;
        document.getElementById('checkout-feedback').textContent = '';
        updateCartUI();
      });

      renderCatalog();
      updateCartUI();
      `
    );
  }

  if (slug === 'auth') {
    return wrapDemoPage(
      'CloudDesk — Demo Auth & Profile Portal',
      '/demo/auth',
      `
      <header class="topbar">
        <span class="brand">CloudDesk Portal</span>
        <span id="auth-status-text" class="muted" data-testid="auth-status">Signed out</span>
      </header>
      <main class="container" style="max-width:520px;">
        <section id="login-card" class="card">
          <h1 style="margin:0 0 6px 0;font-size:20px;">Sign in to CloudDesk</h1>
          <p class="muted" style="margin:0 0 18px 0;">Demo credentials: qa@clouddesk.io / TestPass123</p>
          <div id="login-alert"></div>
          <div style="margin-bottom:12px;">
            <label for="login-email">Work Email</label>
            <input id="login-email" name="email" data-testid="email-input" class="input" type="email" placeholder="qa@clouddesk.io" />
          </div>
          <div style="margin-bottom:12px;">
            <label for="login-password">Password</label>
            <input id="login-password" name="password" data-testid="password-input" class="input" type="password" placeholder="••••••••" />
          </div>
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:16px;">
            <input id="remember-me" name="rememberMe" type="checkbox" />
            <label for="remember-me" style="margin:0;font-weight:500;">Keep me signed in for 14 days</label>
          </div>
          <button type="button" id="login-submit-btn" data-testid="sign-in-btn" class="btn btn-primary" style="width:100%;">Sign In</button>
        </section>

        <section id="profile-card" class="card" style="display:none;">
          <div class="alert alert-success" data-testid="welcome-banner">
            Welcome back, <span id="profile-greeting">QA Engineer</span>
          </div>
          <div style="margin-bottom:12px;">
            <label for="display-name">Display Name</label>
            <input id="display-name" name="displayName" class="input" type="text" value="QA Engineer" />
          </div>
          <div style="margin-bottom:16px;">
            <label for="workspace-role">Default Environment</label>
            <select id="workspace-role" name="environment" class="select">
              <option value="staging">Staging</option>
              <option value="production">Production</option>
              <option value="sandbox">Sandbox</option>
            </select>
          </div>
          <div id="profile-feedback"></div>
          <div style="display:flex;gap:10px;">
            <button type="button" id="save-profile-btn" data-testid="save-profile-btn" class="btn btn-primary">Save Settings</button>
            <button type="button" id="logout-btn" data-testid="logout-btn" class="btn btn-secondary">Sign Out</button>
          </div>
        </section>
      </main>
      `,
      `
      document.getElementById('login-submit-btn').addEventListener('click', function() {
        var email = document.getElementById('login-email').value.trim();
        var pass = document.getElementById('login-password').value;
        var alertBox = document.getElementById('login-alert');
        alertBox.textContent = '';

        if (!email.includes('@') || pass.length < 6) {
          var err = document.createElement('div');
          err.className = 'alert alert-error';
          err.setAttribute('data-testid', 'login-error');
          err.textContent = 'Invalid email or password (minimum 6 characters).';
          alertBox.appendChild(err);
          return;
        }
        document.getElementById('login-card').style.display = 'none';
        document.getElementById('profile-card').style.display = 'block';
        document.getElementById('auth-status-text').textContent = email;
      });

      document.getElementById('save-profile-btn').addEventListener('click', function() {
        var name = document.getElementById('display-name').value.trim() || 'QA Engineer';
        var env = document.getElementById('workspace-role').value;
        document.getElementById('profile-greeting').textContent = name;
        var fb = document.getElementById('profile-feedback');
        fb.textContent = '';
        var msg = document.createElement('div');
        msg.className = 'alert alert-success';
        msg.setAttribute('data-testid', 'profile-saved');
        msg.textContent = 'Saved profile for ' + name + ' (' + env + ').';
        fb.appendChild(msg);
      });

      document.getElementById('logout-btn').addEventListener('click', function() {
        document.getElementById('profile-card').style.display = 'none';
        document.getElementById('login-card').style.display = 'block';
        document.getElementById('auth-status-text').textContent = 'Signed out';
        document.getElementById('login-password').value = '';
        document.getElementById('profile-feedback').textContent = '';
      });
      `
    );
  }

  if (slug === 'workspace') {
    return wrapDemoPage(
      'SprintFlow — Demo Issue Tracker',
      '/demo/workspace',
      `
      <header class="topbar">
        <span class="brand">SprintFlow Tracker</span>
        <span id="open-count-label" class="muted" data-testid="task-counter">2 open tasks</span>
      </header>
      <main class="container">
        <div class="card" style="margin-bottom:20px;">
          <h2 style="margin:0 0 12px 0;font-size:15px;">Create Task</h2>
          <div class="grid grid-3" style="align-items:end;">
            <div>
              <label for="task-title">Task Title</label>
              <input id="task-title" name="taskTitle" data-testid="task-title-input" class="input" type="text" placeholder="Verify checkout flow..." />
            </div>
            <div>
              <label for="task-priority">Priority</label>
              <select id="task-priority" name="priority" data-testid="task-priority-select" class="select">
                <option value="High">High</option>
                <option value="Medium" selected>Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <div>
              <button type="button" id="add-task-btn" data-testid="add-task-btn" class="btn btn-primary" style="width:100%;">Add Task</button>
            </div>
          </div>
        </div>

        <div style="display:flex;gap:8px;margin-bottom:14px;">
          <button type="button" class="btn btn-secondary" data-filter="all" id="filter-all">All</button>
          <button type="button" class="btn btn-secondary" data-filter="open" id="filter-open">Open</button>
          <button type="button" class="btn btn-secondary" data-filter="done" id="filter-done">Done</button>
        </div>

        <div id="tasks-container" class="card" style="padding:0;overflow:hidden;"></div>
      </main>
      `,
      `
      var tasks = [
        { id: 1, title: 'Validate login error banner', priority: 'High', done: false },
        { id: 2, title: 'Export regression sheet to Excel', priority: 'Medium', done: false }
      ];
      var nextId = 3;
      var activeFilter = 'all';

      function renderTasks() {
        var openCount = tasks.filter(function(t) { return !t.done; }).length;
        document.getElementById('open-count-label').textContent = openCount + ' open task' + (openCount === 1 ? '' : 's');

        var container = document.getElementById('tasks-container');
        container.textContent = '';

        var visible = tasks.filter(function(t) {
          if (activeFilter === 'open') return !t.done;
          if (activeFilter === 'done') return t.done;
          return true;
        });

        if (!visible.length) {
          var empty = document.createElement('div');
          empty.style.cssText = 'padding:24px;text-align:center;';
          empty.className = 'muted';
          empty.textContent = 'No tasks match this filter.';
          container.appendChild(empty);
          return;
        }

        visible.forEach(function(task) {
          var row = document.createElement('div');
          row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid #E2E8F0;';

          var left = document.createElement('div');
          left.style.cssText = 'display:flex;align-items:center;gap:10px;';

          var cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.checked = task.done;
          cb.setAttribute('aria-label', 'Complete ' + task.title);
          cb.onchange = function() {
            task.done = cb.checked;
            renderTasks();
          };

          var label = document.createElement('span');
          label.textContent = task.title + ' · ' + task.priority;
          if (task.done) label.style.textDecoration = 'line-through';

          left.appendChild(cb);
          left.appendChild(label);

          var delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'btn btn-danger';
          delBtn.style.padding = '4px 10px';
          delBtn.textContent = 'Delete';
          delBtn.onclick = function() {
            tasks = tasks.filter(function(item) { return item.id !== task.id; });
            renderTasks();
          };

          row.appendChild(left);
          row.appendChild(delBtn);
          container.appendChild(row);
        });
      }

      document.getElementById('add-task-btn').addEventListener('click', function() {
        var titleInput = document.getElementById('task-title');
        var title = titleInput.value.trim();
        if (!title) return;
        var priority = document.getElementById('task-priority').value;
        tasks.unshift({ id: nextId++, title: title, priority: priority, done: false });
        titleInput.value = '';
        renderTasks();
      });

      ['all', 'open', 'done'].forEach(function(f) {
        document.getElementById('filter-' + f).addEventListener('click', function() {
          activeFilter = f;
          renderTasks();
        });
      });

      renderTasks();
      `
    );
  }

  return null;
}
