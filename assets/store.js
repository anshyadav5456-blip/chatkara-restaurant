(function () {
  var KEY = "chatkara_static_demo_v1";

  function nowMinus(mins) {
    return new Date(Date.now() - mins * 60000).toISOString();
  }

  function defaultState() {
    return {
      menu: JSON.parse(JSON.stringify(window.CHATKARA_SEED.items)),
      categories: JSON.parse(JSON.stringify(window.CHATKARA_SEED.categories)),
      upiId: window.CHATKARA_SEED.upiId || "chatkara.bandra@upi",
      openingHours: window.CHATKARA_SEED.openingHours || "10:00 - 23:30",
      tables: Array.from({ length: 10 }, function (_, i) {
        var num = String(i + 1).padStart(2, "0");
        return {
          number: num,
          label: "Table " + num,
          capacity: i < 4 ? 2 : i < 8 ? 4 : 6,
          section: i < 6 ? "Main Dining" : "Terrace",
          enabled: true,
        };
      }),
      orders: [
        {
          id: "ord_d1",
          orderNumber: "CHK-LIVE-01",
          table: "03",
          customer: "Aarav Mehta",
          items: [
            { name: "Smoked Paneer Tikka", qty: 2, price: 360, note: "Less spicy" },
            { name: "Alphonso Saffron Mango Lassi", qty: 1, price: 185, note: "" },
          ],
          subtotal: 905,
          tax: 45,
          total: 950,
          paymentMethod: "PAY_AT_COUNTER",
          paymentStatus: "PENDING",
          status: "NEW",
          waiter: "",
          createdAt: nowMinus(6),
        },
        {
          id: "ord_d2",
          orderNumber: "CHK-LIVE-02",
          table: "04",
          customer: "Priya Sharma",
          items: [
            { name: "Old Delhi Butter Chicken", qty: 1, price: 440, note: "" },
            { name: "Garlic Butter Naan", qty: 2, price: 95, note: "Extra butter" },
          ],
          subtotal: 630,
          tax: 32,
          total: 662,
          paymentMethod: "UPI_QR",
          paymentStatus: "PAID",
          status: "PREPARING",
          waiter: "",
          createdAt: nowMinus(14),
        },
        {
          id: "ord_d3",
          orderNumber: "CHK-LIVE-03",
          table: "06",
          customer: "Kabir Verma",
          items: [
            { name: "Wok-Tossed Chilli Paneer", qty: 1, price: 340, note: "Extra crispy" },
            { name: "Smoky Veg Hakka Noodles", qty: 1, price: 285, note: "" },
          ],
          subtotal: 625,
          tax: 31,
          total: 656,
          paymentMethod: "PAY_AT_COUNTER",
          paymentStatus: "PENDING",
          status: "READY",
          waiter: "",
          createdAt: nowMinus(22),
        },
        {
          id: "ord_d4",
          orderNumber: "CHK-H1001",
          table: "01",
          customer: "Neha Kulkarni",
          items: [
            { name: "Hyderabadi Chicken Dum Biryani", qty: 2, price: 420, note: "" },
            { name: "Kulhad Spiced Masala Chai", qty: 2, price: 110, note: "" },
          ],
          subtotal: 1060,
          tax: 53,
          total: 1113,
          paymentMethod: "UPI_QR",
          paymentStatus: "PAID",
          status: "COMPLETED",
          waiter: "Rahul",
          createdAt: nowMinus(95),
        },
        {
          id: "ord_d5",
          orderNumber: "CHK-H1002",
          table: "02",
          customer: "Arjun Malhotra",
          items: [
            { name: "24-Hour Dal Makhani", qty: 1, price: 345, note: "" },
            { name: "Truffle Lachha Paratha", qty: 2, price: 110, note: "" },
          ],
          subtotal: 565,
          tax: 28,
          total: 593,
          paymentMethod: "CASH",
          paymentStatus: "PAID",
          status: "COMPLETED",
          waiter: "Priya",
          createdAt: nowMinus(160),
        },
      ],
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    var st = defaultState();
    save(st);
    return st;
  }

  function save(st) {
    try {
      localStorage.setItem(KEY, JSON.stringify(st));
    } catch (e) {}
  }

  function fmtINR(n) {
    return "₹" + Math.round(Number(n) || 0).toLocaleString("en-IN");
  }

  function fmtTimeIST(iso) {
    try {
      return new Date(iso).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
    } catch (e) {
      return "";
    }
  }

  function toast(msg) {
    var el = document.getElementById("toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast";
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(el._t);
    el._t = setTimeout(function () {
      el.classList.remove("show");
    }, 2800);
  }

  function statusBadge(s) {
    var map = {
      NEW: "badge-amber",
      ACCEPTED: "badge-sky",
      PREPARING: "badge-orange",
      READY: "badge-green",
      COLLECTED: "badge-sky",
      SERVED: "badge-green",
      COMPLETED: "badge-dark",
      CANCELLED: "badge-red",
      PAID: "badge-green",
      PENDING: "badge-amber",
    };
    return '<span class="badge ' + (map[s] || "badge-gold") + '">' + String(s).replace(/_/g, " ") + "</span>";
  }

  window.ChatkaraDemo = {
    load: load,
    save: save,
    reset: function () {
      var st = defaultState();
      save(st);
      return st;
    },
    fmtINR: fmtINR,
    fmtTimeIST: fmtTimeIST,
    toast: toast,
    statusBadge: statusBadge,
  };
})();
