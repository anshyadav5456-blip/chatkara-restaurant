(function () {
  var KEY = "chatkara_static_demo_v1";
  var HIST_VER = 2;

  var IST_TZ = "Asia/Kolkata";

  function getISTParts(dateObj) {
    var parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: IST_TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(dateObj);
    var map = {};
    parts.forEach(function (p) { map[p.type] = p.value; });
    var hr = map.hour === "24" ? "00" : map.hour;
    return {
      y: Number(map.year),
      m: Number(map.month),
      d: Number(map.day),
      dateKey: map.year + "-" + map.month + "-" + map.day,
      monthKey: map.year + "-" + map.month,
      hour: Number(hr),
      minute: Number(map.minute),
    };
  }

  function istDateKey(iso) {
    try { return getISTParts(new Date(iso)).dateKey; } catch (e) { return ""; }
  }

  function istMonthKey(iso) {
    try { return getISTParts(new Date(iso)).monthKey; } catch (e) { return ""; }
  }

  function istHour(iso) {
    try { return getISTParts(new Date(iso)).hour; } catch (e) { return 12; }
  }

  function makeISTISO(y, m, d, hour, min) {
    var mm = String(m).padStart(2, "0");
    var dd = String(d).padStart(2, "0");
    var hh = String(hour).padStart(2, "0");
    var mi = String(min || 0).padStart(2, "0");
    return new Date(y + "-" + mm + "-" + dd + "T" + hh + ":" + mi + ":00+05:30").toISOString();
  }

  function shiftDate(dateKey, deltaDays) {
    var p = dateKey.split("-").map(Number);
    var dt = new Date(Date.UTC(p[0], p[1] - 1, p[2] + deltaDays));
    return (
      dt.getUTCFullYear() + "-" +
      String(dt.getUTCMonth() + 1).padStart(2, "0") + "-" +
      String(dt.getUTCDate()).padStart(2, "0")
    );
  }

  function shiftMonth(monthKey, deltaMonths) {
    var p = monthKey.split("-").map(Number);
    var dt = new Date(Date.UTC(p[0], p[1] - 1 + deltaMonths, 1));
    return dt.getUTCFullYear() + "-" + String(dt.getUTCMonth() + 1).padStart(2, "0");
  }

  function daysInMonth(monthKey) {
    var p = monthKey.split("-").map(Number);
    return new Date(Date.UTC(p[0], p[1], 0)).getUTCDate();
  }

  function todayIST() { return getISTParts(new Date()).dateKey; }
  function yesterdayIST() { return shiftDate(todayIST(), -1); }
  function thisMonthIST() { return getISTParts(new Date()).monthKey; }

  function fmtMonthLabel(monthKey) {
    try {
      var p = monthKey.split("-").map(Number);
      return new Date(Date.UTC(p[0], p[1] - 1, 15)).toLocaleString("en-IN", {
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      });
    } catch (e) {
      return monthKey;
    }
  }

  function fmtDateLabel(dateKey) {
    try {
      var p = dateKey.split("-").map(Number);
      return new Date(Date.UTC(p[0], p[1] - 1, p[2])).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      });
    } catch (e) {
      return dateKey;
    }
  }

  function safeTodayMinutesAgo(minsAgo) {
    var now = new Date();
    var p = getISTParts(now);
    var target = new Date(now.getTime() - minsAgo * 60000);
    if (getISTParts(target).dateKey === p.dateKey) return target.toISOString();
    var minToday = Math.max(0, p.hour * 60 + p.minute - Math.min(minsAgo, 45));
    return makeISTISO(p.y, p.m, p.d, Math.floor(minToday / 60), minToday % 60);
  }

  function makeOrder(id, num, table, customer, items, payMethod, payStatus, status, waiter, createdAt) {
    var sub = items.reduce(function (s, i) { return s + i.qty * i.price; }, 0);
    var tax = Math.round(sub * 0.05);
    return {
      id: id,
      orderNumber: num,
      table: table,
      customer: customer,
      items: items,
      subtotal: sub,
      tax: tax,
      total: sub + tax,
      paymentMethod: payMethod,
      paymentStatus: payStatus,
      status: status,
      waiter: waiter || "",
      createdAt: createdAt,
      isDemoSeed: true,
    };
  }

  function buildTodayOrders() {
    return [
      makeOrder("ord_d1", "CHK-LIVE-01", "03", "Aarav Mehta", [
        { name: "Smoked Paneer Tikka", qty: 2, price: 360, note: "Less spicy" },
        { name: "Alphonso Saffron Mango Lassi", qty: 1, price: 185, note: "" },
      ], "PAY_AT_COUNTER", "PENDING", "NEW", "", safeTodayMinutesAgo(6)),
      makeOrder("ord_d2", "CHK-LIVE-02", "04", "Priya Sharma", [
        { name: "Chatkara Butter Chicken", qty: 1, price: 485, note: "" },
        { name: "Burnt Garlic Butter Naan", qty: 2, price: 95, note: "Extra butter" },
      ], "UPI_QR", "PAID", "PREPARING", "", safeTodayMinutesAgo(14)),
      makeOrder("ord_d3", "CHK-LIVE-03", "06", "Kabir Verma", [
        { name: "Wok-Tossed Chilli Paneer", qty: 1, price: 340, note: "Extra crispy" },
        { name: "Smoky Veg Hakka Noodles", qty: 1, price: 285, note: "" },
      ], "PAY_AT_COUNTER", "PENDING", "READY", "", safeTodayMinutesAgo(22)),
      makeOrder("ord_d4", "CHK-H1001", "01", "Neha Kulkarni", [
        { name: "Hyderabadi Chicken Dum Biryani", qty: 2, price: 460, note: "" },
        { name: "Kulhad Spiced Masala Chai", qty: 2, price: 110, note: "" },
      ], "UPI_QR", "PAID", "COMPLETED", "Rahul", safeTodayMinutesAgo(85)),
      makeOrder("ord_d5", "CHK-H1002", "02", "Arjun Malhotra", [
        { name: "24-Hour Dal Makhani", qty: 1, price: 345, note: "" },
        { name: "Truffle Lachha Paratha", qty: 2, price: 110, note: "" },
      ], "CASH", "PAID", "COMPLETED", "Priya", safeTodayMinutesAgo(140)),
    ];
  }

  function buildHistoricalOrders() {
    var out = [];
    var yKey = yesterdayIST();
    var yp = yKey.split("-").map(Number);

    // Yesterday (5 demo orders)
    var ySpecs = [
      ["ord_hist_y1", "CHK-Y201", "03", "Rohan Kapoor", [{ name: "Angara Chicken Tikka", qty: 1, price: 420 }, { name: "Burnt Garlic Butter Naan", qty: 3, price: 95 }], "UPI_QR", "PAID", "COMPLETED", "Rahul", 12, 30],
      ["ord_hist_y2", "CHK-Y202", "05", "Sneha Joshi", [{ name: "Smoked Paneer Tikka", qty: 2, price: 360 }, { name: "Alphonso Saffron Mango Lassi", qty: 2, price: 185 }], "CASH", "PAID", "COMPLETED", "Priya", 14, 15],
      ["ord_hist_y3", "CHK-Y203", "07", "Vikram Nair", [{ name: "Hyderabadi Chicken Dum Biryani", qty: 2, price: 460 }, { name: "Warm Saffron Gulab Jamun", qty: 2, price: 215 }], "UPI_QR", "PAID", "COMPLETED", "Rahul", 19, 20],
      ["ord_hist_y4", "CHK-Y204", "02", "Meera Desai", [{ name: "Chatkara Butter Chicken", qty: 1, price: 485 }, { name: "24-Hour Dal Makhani", qty: 1, price: 345 }, { name: "Burnt Garlic Butter Naan", qty: 2, price: 95 }], "UPI_QR", "PAID", "COMPLETED", "Priya", 20, 45],
      ["ord_hist_y5", "CHK-Y205", "09", "Aditya Rao", [{ name: "Wok-Tossed Chilli Paneer", qty: 2, price: 340 }, { name: "Smoky Veg Hakka Noodles", qty: 1, price: 285 }], "CASH", "PAID", "COMPLETED", "Rahul", 21, 35],
    ];
    ySpecs.forEach(function (s) {
      out.push(makeOrder(s[0], s[1], s[2], s[3], s[4], s[5], s[6], s[7], s[8], makeISTISO(yp[0], yp[1], yp[2], s[9], s[10])));
    });

    // Earlier days in This Month (before yesterday)
    var tKey = todayIST();
    var tp = tKey.split("-").map(Number);
    var poolDishes = [
      [{ name: "Chatkara Butter Chicken", qty: 2, price: 485 }, { name: "Burnt Garlic Butter Naan", qty: 4, price: 95 }],
      [{ name: "Smoked Paneer Tikka", qty: 2, price: 360 }, { name: "24-Hour Dal Makhani", qty: 1, price: 345 }],
      [{ name: "Hyderabadi Chicken Dum Biryani", qty: 2, price: 460 }, { name: "Alphonso Saffron Mango Lassi", qty: 2, price: 185 }],
      [{ name: "Kashmiri Lamb Rogan Josh", qty: 1, price: 590 }, { name: "Truffle Lachha Paratha", qty: 2, price: 110 }],
      [{ name: "Wok-Tossed Chilli Paneer", qty: 1, price: 340 }, { name: "Fiery Schezwan Fried Rice", qty: 2, price: 295 }],
      [{ name: "Heirloom Samosa Chaat", qty: 2, price: 245 }, { name: "Kulhad Spiced Masala Chai", qty: 3, price: 110 }],
      [{ name: "Lasooni Palak Paneer", qty: 2, price: 375 }, { name: "Aged Basmati Jeera Pulao", qty: 1, price: 220 }],
      [{ name: "Malabar Chilli Prawns", qty: 1, price: 540 }, { name: "Rose & Kokum Fizz", qty: 2, price: 160 }],
    ];
    var guestNames = ["Ananya Iyer", "Devansh Shah", "Ritika Bansal", "Karan Gill", "Ishita Sen", "Manish Tiwari", "Pooja Hegde", "Siddharth Bose", "Tanya Arora", "Nikhil Jain"];
    var idx = 0;
    for (var day = 2; day <= tp[2] - 2; day += 3) {
      var hr1 = 13 + (idx % 3);
      var hr2 = 19 + (idx % 3);
      out.push(makeOrder(
        "ord_hist_tm_" + day + "a",
        "CHK-M" + String(day).padStart(2, "0") + "1",
        String(((idx * 2) % 10) + 1).padStart(2, "0"),
        guestNames[idx % guestNames.length],
        poolDishes[idx % poolDishes.length],
        idx % 3 === 0 ? "CASH" : "UPI_QR",
        "PAID",
        "COMPLETED",
        idx % 2 === 0 ? "Rahul" : "Priya",
        makeISTISO(tp[0], tp[1], day, hr1, 15)
      ));
      out.push(makeOrder(
        "ord_hist_tm_" + day + "b",
        "CHK-M" + String(day).padStart(2, "0") + "2",
        String(((idx * 3 + 1) % 10) + 1).padStart(2, "0"),
        guestNames[(idx + 4) % guestNames.length],
        poolDishes[(idx + 2) % poolDishes.length],
        idx % 2 === 0 ? "UPI_QR" : "CASH",
        "PAID",
        "COMPLETED",
        idx % 2 === 0 ? "Priya" : "Rahul",
        makeISTISO(tp[0], tp[1], day, hr2, 35)
      ));
      idx++;
    }

    // Previous Month (last month — 12 demo orders)
    var pmKey = shiftMonth(thisMonthIST(), -1);
    var pmp = pmKey.split("-").map(Number);
    var pmMaxDay = daysInMonth(pmKey);
    [2, 5, 8, 11, 14, 17, 20, 22, 24, 26, 27, pmMaxDay - 1].forEach(function (d, i) {
      var safeDay = Math.max(1, Math.min(pmMaxDay, d));
      out.push(makeOrder(
        "ord_hist_pm_" + (i + 1),
        "CHK-PM" + String(i + 101),
        String((i % 10) + 1).padStart(2, "0"),
        guestNames[(i + 2) % guestNames.length],
        poolDishes[(i + 1) % poolDishes.length],
        i % 3 === 1 ? "CASH" : "UPI_QR",
        "PAID",
        "COMPLETED",
        i % 2 === 0 ? "Rahul" : "Priya",
        makeISTISO(pmp[0], pmp[1], safeDay, i % 2 === 0 ? 13 + (i % 2) : 19 + (i % 3), (i * 11) % 55)
      ));
    });

    // 2 Months Ago (8 demo orders for deeper previous-month browsing)
    var m2Key = shiftMonth(thisMonthIST(), -2);
    var m2p = m2Key.split("-").map(Number);
    var m2MaxDay = daysInMonth(m2Key);
    [3, 7, 10, 14, 18, 21, 24, m2MaxDay - 2].forEach(function (d, i) {
      var safeDay = Math.max(1, Math.min(m2MaxDay, d));
      out.push(makeOrder(
        "ord_hist_m2_" + (i + 1),
        "CHK-P2" + String(i + 201),
        String(((i + 3) % 10) + 1).padStart(2, "0"),
        guestNames[(i + 5) % guestNames.length],
        poolDishes[(i + 3) % poolDishes.length],
        i % 2 === 0 ? "UPI_QR" : "CASH",
        "PAID",
        "COMPLETED",
        i % 2 === 0 ? "Priya" : "Rahul",
        makeISTISO(m2p[0], m2p[1], safeDay, i % 2 === 0 ? 14 : 20, (i * 13) % 55)
      ));
    });

    return out;
  }

  function defaultState() {
    var allOrders = buildTodayOrders().concat(buildHistoricalOrders());
    allOrders.sort(function (a, b) {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    return {
      historyVersion: HIST_VER,
      menu: JSON.parse(JSON.stringify(window.CHATKARA_SEED.items)),
      categories: JSON.parse(JSON.stringify(window.CHATKARA_SEED.categories)),
      upiId: window.CHATKARA_SEED.upiId || "chatkara.bandra@upi",
      upiQrDataUrl: "",
      paymentQrNote: "Scan with GPay / PhonePe / Paytm. Demo mode — no real money is debited.",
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
      orders: allOrders,
    };
  }

  function migrate(st) {
    var changed = false;
    if (typeof st.upiQrDataUrl !== "string") { st.upiQrDataUrl = ""; changed = true; }
    if (typeof st.paymentQrNote !== "string") {
      st.paymentQrNote = "Scan with GPay / PhonePe / Paytm. Demo mode — no real money is debited.";
      changed = true;
    }
    if (!st.historyVersion || st.historyVersion < HIST_VER) {
      var seen = {};
      (st.orders || []).forEach(function (o) { seen[o.id] = true; });
      var hist = buildHistoricalOrders();
      hist.forEach(function (o) {
        if (!seen[o.id]) {
          st.orders.push(o);
          seen[o.id] = true;
        }
      });
      st.orders.sort(function (a, b) {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
      st.historyVersion = HIST_VER;
      changed = true;
    }
    return changed;
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var st = JSON.parse(raw);
        if (migrate(st)) save(st);
        return st;
      }
    } catch (e) {}
    var fresh = defaultState();
    save(fresh);
    return fresh;
  }

  function save(st) {
    try {
      localStorage.setItem(KEY, JSON.stringify(st));
      return true;
    } catch (e) {
      toast("Storage limit reached — use a smaller image.");
      return false;
    }
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtINR(n) {
    return "₹" + Math.round(Number(n) || 0).toLocaleString("en-IN");
  }

  function fmtTimeIST(iso) {
    try {
      return new Date(iso).toLocaleString("en-IN", {
        timeZone: IST_TZ,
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
    return '<span class="badge ' + (map[s] || "badge-gold") + '">' + esc(String(s).replace(/_/g, " ")) + "</span>";
  }

  function compressImageFile(file, maxDim, cb) {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) {
      toast("Please upload a JPG, PNG, or WEBP image.");
      return;
    }
    var reader = new FileReader();
    reader.onload = function (ev) {
      var img = new Image();
      img.onload = function () {
        var w = img.width;
        var h = img.height;
        var scale = Math.min(1, (maxDim || 480) / Math.max(w, h));
        var cw = Math.max(1, Math.round(w * scale));
        var ch = Math.max(1, Math.round(h * scale));
        var canvas = document.createElement("canvas");
        canvas.width = cw;
        canvas.height = ch;
        var ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, cw, ch);
        ctx.drawImage(img, 0, 0, cw, ch);
        var url = canvas.toDataURL(file.type === "image/png" ? "image/png" : "image/jpeg", 0.82);
        cb(url);
      };
      img.onerror = function () { toast("Could not read image file."); };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  window.ChatkaraDemo = {
    load: load,
    save: save,
    reset: function () {
      var st = defaultState();
      save(st);
      return st;
    },
    esc: esc,
    fmtINR: fmtINR,
    fmtTimeIST: fmtTimeIST,
    toast: toast,
    statusBadge: statusBadge,
    compressImageFile: compressImageFile,
    istDateKey: istDateKey,
    istMonthKey: istMonthKey,
    istHour: istHour,
    todayIST: todayIST,
    yesterdayIST: yesterdayIST,
    thisMonthIST: thisMonthIST,
    shiftMonth: shiftMonth,
    daysInMonth: daysInMonth,
    fmtMonthLabel: fmtMonthLabel,
    fmtDateLabel: fmtDateLabel,
  };
})();
