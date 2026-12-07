/**
 * Khung chat AI cho trang brochure. Chèn đúng 1 dòng trước </body>:
 *   <script src="chat-widget.js" data-api="https://TEN-WORKER.TEN-TAI-KHOAN.workers.dev/api/chat" data-brand="Delight Diving" defer></script>
 *
 * - data-api: địa chỉ /api/chat của Worker. Để trống hoặc thêm thuộc tính data-mock thì chạy chế độ giả lập (chỉ để xem giao diện).
 * - data-brand: tên hiển thị trên đầu khung chat.
 * Không sửa bất kỳ mã nào có sẵn của trang. Chỉ đọc: ngôn ngữ (html[data-lang]), điểm lặn (html[data-loc]),
 * màu (--orange, --navy, --zalo, --wa), các nút liên hệ (a[data-link=call|zalo|wa]) và thanh .dock.
 */
(function () {
  "use strict";
  if (window.__ddChatLoaded) return;
  window.__ddChatLoaded = true;

  var script = document.currentScript || document.querySelector('script[src*="chat-widget"]');
  var API = ((script && script.getAttribute("data-api")) || "").trim();
  // Quên gõ https:// thì trình duyệt hiểu là đường dẫn trong cùng trang và gửi nhầm vào github.io. Tự thêm vào.
  if (API && !/^https?:\/\//i.test(API)) API = "https://" + API.replace(/^\/+/, "");
  var BRAND = (script && script.getAttribute("data-brand")) || "Delight Diving";
  var MOCK = !API || (script && script.hasAttribute("data-mock"));
  var MAX_CHARS = 500;
  var STORE_KEY = "ddchat:" + location.pathname;

  /* ---------- Chữ theo ngôn ngữ ---------- */
  var I18N = {
    vi: {
      sub: "Trợ lý AI",
      greet: "Xin chào! Mình là trợ lý AI của {brand}. Bạn muốn hỏi về tour, giá hay khóa học lặn?",
      chips: [
        ["Giá tour bao nhiêu?", "Giá tour bao nhiêu?"],
        ["Lịch trình và giờ khởi hành", "Lịch trình và giờ khởi hành như thế nào?"],
        ["Chưa biết lặn có đi được không?", "Tôi chưa biết lặn, có đi được không?"],
        ["Khóa học lấy chứng chỉ", "Khóa học lấy chứng chỉ SSI như thế nào?"]
      ],
      placeholder: "Nhập câu hỏi...", send: "Gửi", typing: "Đang trả lời...",
      note: "Trợ lý AI, thông tin chỉ mang tính tham khảo. Để đặt chỗ vui lòng liên hệ trực tiếp.",
      handoff: "Liên hệ trực tiếp:", call: "Gọi", open: "Mở khung chat", close: "Đóng",
      errGeneric: "Xin lỗi, hiện mình chưa trả lời được. Bạn vui lòng liên hệ trực tiếp nhé.",
      errRate: "Bạn đã gửi khá nhiều tin nhắn. Vui lòng thử lại sau hoặc liên hệ trực tiếp nhé.",
      errOff: "Trợ lý AI đang tạm nghỉ. Bạn vui lòng liên hệ trực tiếp nhé."
    },
    en: {
      sub: "AI assistant",
      greet: "Hi! I'm the AI assistant of {brand}. Ask me about tours, prices or diving courses.",
      chips: [
        ["How much are the tours?", "How much are the tours?"],
        ["Schedule and departure time", "What is the schedule and departure time?"],
        ["I've never dived, can I join?", "I've never dived before, can I join?"],
        ["Certification courses", "How do the SSI certification courses work?"]
      ],
      placeholder: "Type your question...", send: "Send", typing: "Typing...",
      note: "AI assistant, information is for reference only. To book, please contact us directly.",
      handoff: "Contact us directly:", call: "Call", open: "Open chat", close: "Close",
      errGeneric: "Sorry, I can't answer right now. Please contact us directly.",
      errRate: "You have sent quite a few messages. Please try again later or contact us directly.",
      errOff: "The AI assistant is taking a break. Please contact us directly."
    },
    ru: {
      sub: "ИИ-ассистент",
      greet: "Здравствуйте! Я ИИ-ассистент {brand}. Спросите о турах, ценах или курсах дайвинга.",
      chips: [
        ["Сколько стоят туры?", "Сколько стоят туры?"],
        ["Расписание и время отправления", "Каково расписание и время отправления?"],
        ["Я никогда не нырял, можно ехать?", "Я никогда не нырял, могу ли я поехать?"],
        ["Курсы с сертификатом", "Как проходят курсы с сертификатом SSI?"]
      ],
      placeholder: "Введите вопрос...", send: "Отправить", typing: "Отвечаю...",
      note: "ИИ-ассистент, информация носит справочный характер. Для бронирования свяжитесь с нами напрямую.",
      handoff: "Свяжитесь с нами:", call: "Позвонить", open: "Открыть чат", close: "Закрыть",
      errGeneric: "Извините, сейчас я не могу ответить. Пожалуйста, свяжитесь с нами напрямую.",
      errRate: "Вы отправили слишком много сообщений. Попробуйте позже или свяжитесь с нами напрямую.",
      errOff: "ИИ-ассистент временно недоступен. Пожалуйста, свяжитесь с нами напрямую."
    }
  };

  function pageLang() {
    var el = document.documentElement;
    var l = String(el.getAttribute("data-lang") || el.getAttribute("lang") || "vi").slice(0, 2).toLowerCase();
    return I18N[l] ? l : "vi";
  }
  function pageLoc() { return document.documentElement.getAttribute("data-loc") || ""; }
  function T() { return I18N[pageLang()]; }

  /* ---------- Màu, font lấy theo trang ---------- */
  function cssVar(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }

  var CSS = [
    "#dd-chat{--c-accent:#FF9A2E;--c-ink:#07214F;--c-zalo:#0068FF;--c-wa:#128C4A;--c-font:system-ui,sans-serif;font-family:var(--c-font);font-size:15px;line-height:1.45;color:var(--c-ink)}",
    "#dd-chat *{box-sizing:border-box;font-family:inherit}",
    "#dd-chat .dd-bubble{position:fixed;z-index:99990;width:58px;height:58px;border-radius:50%;border:0;background:var(--c-accent);color:var(--c-ink);cursor:pointer;display:grid;place-items:center;box-shadow:0 6px 18px rgba(0,0,0,.4);transition:transform .15s}",
    "#dd-chat .dd-bubble:hover{transform:scale(1.06)}",
    "#dd-chat .dd-bubble svg{width:28px;height:28px;fill:currentColor}",
    "#dd-chat .dd-panel{position:fixed;z-index:99995;display:flex;flex-direction:column;background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 12px 40px rgba(0,0,0,.45)}",
    "#dd-chat .dd-panel[hidden],#dd-chat .dd-bubble[hidden]{display:none}",
    "#dd-chat .dd-head{display:flex;align-items:center;gap:12px;background:var(--c-ink);color:#fff;padding:14px 16px}",
    "#dd-chat .dd-head .dd-t{flex:1;min-width:0}",
    "#dd-chat .dd-head strong{display:block;font-size:16px}",
    "#dd-chat .dd-head span{font-size:12.5px;opacity:.85}",
    "#dd-chat .dd-x{background:transparent;border:0;color:#fff;font-size:26px;line-height:1;cursor:pointer;width:40px;height:40px;border-radius:10px}",
    "#dd-chat .dd-x:hover{background:rgba(255,255,255,.14)}",
    "#dd-chat .dd-msgs{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px;overscroll-behavior:contain;background:#fff}",
    "#dd-chat .dd-m{max-width:86%;padding:10px 13px;border-radius:16px;white-space:pre-wrap;word-wrap:break-word;overflow-wrap:anywhere}",
    "#dd-chat .dd-m.bot{align-self:flex-start;background:#EAF0FB;border-bottom-left-radius:5px}",
    "#dd-chat .dd-m.user{align-self:flex-end;background:var(--c-accent);color:var(--c-ink);border-bottom-right-radius:5px}",
    "#dd-chat .dd-chips{display:flex;flex-wrap:wrap;gap:8px}",
    "#dd-chat .dd-chip{background:#F4F8FF;color:var(--c-ink);border:1.5px solid #C9D6EE;border-radius:999px;padding:8px 13px;font-size:14px;cursor:pointer;text-align:left}",
    "#dd-chat .dd-chip:hover{border-color:var(--c-accent);background:#fff}",
    "#dd-chat .dd-typing{display:flex;align-items:center;gap:8px;color:#4b5b78;font-size:13.5px}",
    "#dd-chat .dd-dots{display:inline-flex;gap:4px}",
    "#dd-chat .dd-dots i{width:6px;height:6px;border-radius:50%;background:#7d8db0;animation:ddb 1.1s infinite ease-in-out}",
    "#dd-chat .dd-dots i:nth-child(2){animation-delay:.18s}#dd-chat .dd-dots i:nth-child(3){animation-delay:.36s}",
    "@keyframes ddb{0%,80%,100%{opacity:.3;transform:translateY(0)}40%{opacity:1;transform:translateY(-3px)}}",
    "@media (prefers-reduced-motion:reduce){#dd-chat .dd-dots i{animation:none;opacity:.7}#dd-chat .dd-bubble{transition:none}}",
    "#dd-chat .dd-hand{align-self:flex-start;max-width:100%}",
    "#dd-chat .dd-hand p{margin:0 0 6px;font-size:13px;color:#4b5b78}",
    "#dd-chat .dd-hand div{display:flex;flex-wrap:wrap;gap:8px}",
    "#dd-chat .dd-hand a{display:inline-flex;align-items:center;gap:6px;padding:10px 16px;border-radius:12px;text-decoration:none;font-weight:600;font-size:14.5px;color:#fff}",
    "#dd-chat .dd-hand a.call{background:var(--c-accent);color:var(--c-ink)}",
    "#dd-chat .dd-hand a.zalo{background:var(--c-zalo)}",
    "#dd-chat .dd-hand a.wa{background:var(--c-wa)}",
    "#dd-chat .dd-form{display:flex;gap:8px;padding:10px 12px;border-top:1px solid #E1E8F5;background:#fff;align-items:flex-end}",
    "#dd-chat .dd-in{flex:1;resize:none;border:1.5px solid #C9D6EE;border-radius:12px;padding:10px 12px;font-size:16px;line-height:1.35;max-height:110px;color:var(--c-ink);background:#fff}",
    "#dd-chat .dd-in:focus{outline:2px solid var(--c-accent);outline-offset:0;border-color:transparent}",
    "#dd-chat .dd-send{background:var(--c-accent);color:var(--c-ink);border:0;border-radius:12px;padding:0 16px;height:44px;font-weight:700;font-size:15px;cursor:pointer}",
    "#dd-chat .dd-send:disabled{opacity:.5;cursor:default}",
    "#dd-chat .dd-note{margin:0;padding:7px 14px 10px;font-size:12px;color:#5B6B86;background:#fff;text-align:center}",
    "#dd-chat button:focus-visible,#dd-chat a:focus-visible{outline:3px solid var(--c-ink);outline-offset:2px}",
    "@media (min-width:700px){#dd-chat .dd-panel{right:20px;bottom:20px;width:390px;height:min(640px,calc(100vh - 40px))}}",
    "@media (max-width:699px){#dd-chat .dd-panel{left:8px;right:8px;top:8px;bottom:8px;border-radius:16px}}"
  ].join("\n");

  /* ---------- Dựng giao diện ---------- */
  var root = document.createElement("div");
  root.id = "dd-chat";
  var st = document.createElement("style");
  st.id = "dd-chat-css";
  st.textContent = CSS;
  document.head.appendChild(st);

  root.style.setProperty("--c-accent", cssVar("--orange", "#FF9A2E"));
  root.style.setProperty("--c-ink", cssVar("--navy", "#07214F"));
  root.style.setProperty("--c-zalo", cssVar("--zalo", "#0068FF"));
  root.style.setProperty("--c-wa", cssVar("--wa", "#128C4A"));
  var bodyFont = getComputedStyle(document.body).fontFamily;
  if (bodyFont) root.style.setProperty("--c-font", bodyFont);

  root.innerHTML =
    '<button type="button" class="dd-bubble" aria-expanded="false" aria-controls="dd-panel">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9l-5 4v-4H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/></svg>' +
    '</button>' +
    '<section class="dd-panel" id="dd-panel" role="dialog" aria-label="" hidden>' +
      '<div class="dd-head"><div class="dd-t"><strong class="dd-brand"></strong><span class="dd-sub"></span></div>' +
      '<button type="button" class="dd-x">&times;</button></div>' +
      '<div class="dd-msgs" role="log" aria-live="polite"></div>' +
      '<div class="dd-form"><textarea class="dd-in" rows="1" maxlength="' + MAX_CHARS + '"></textarea>' +
      '<button type="button" class="dd-send"></button></div>' +
      '<p class="dd-note"></p>' +
    '</section>';
  document.body.appendChild(root);

  var bubble = root.querySelector(".dd-bubble");
  var panel = root.querySelector(".dd-panel");
  var msgsEl = root.querySelector(".dd-msgs");
  var input = root.querySelector(".dd-in");
  var sendBtn = root.querySelector(".dd-send");
  var closeBtn = root.querySelector(".dd-x");

  var history = [];      // [{role, content}] gửi lên backend
  var greetEl = null, chipsEl = null, typingEl = null;
  var busy = false;

  /* ---------- Vị trí bong bóng: nằm trên thanh nút liên hệ .dock ---------- */
  function placeBubble() {
    var bottom = 20, right = 18;
    var dock = document.querySelector(".dock");
    if (dock) {
      var r = dock.getBoundingClientRect();
      if (r.height > 0 && r.bottom > 0 && r.top < window.innerHeight) {
        bottom = Math.round(window.innerHeight - r.top) + 12;
        right = r.width < window.innerWidth * 0.8 ? Math.max(12, Math.round(window.innerWidth - r.right)) : 14;
      }
    }
    bubble.style.bottom = bottom + "px";
    bubble.style.right = right + "px";
  }

  /* ---------- Chữ giao diện (đổi theo ngôn ngữ trang) ---------- */
  function applyLang() {
    var t = T();
    root.querySelector(".dd-brand").textContent = BRAND;
    root.querySelector(".dd-sub").textContent = t.sub;
    panel.setAttribute("aria-label", BRAND + " - " + t.sub);
    bubble.setAttribute("aria-label", t.open);
    closeBtn.setAttribute("aria-label", t.close);
    input.setAttribute("placeholder", t.placeholder);
    input.setAttribute("aria-label", t.placeholder);
    sendBtn.textContent = t.send;
    root.querySelector(".dd-note").textContent = t.note;
    if (greetEl) greetEl.textContent = t.greet.replace("{brand}", BRAND);
    if (chipsEl) renderChips();
    if (typingEl) typingEl.querySelector("span.t").textContent = t.typing;
    var hs = msgsEl.querySelectorAll(".dd-hand");
    for (var i = 0; i < hs.length; i++) hs[i].querySelector("p").textContent = t.handoff;
    var cs = msgsEl.querySelectorAll(".dd-hand a.call");
    for (var j = 0; j < cs.length; j++) cs[j].textContent = t.call;
  }

  function renderChips() {
    chipsEl.innerHTML = "";
    var chips = T().chips;
    chips.forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "dd-chip";
      b.textContent = c[0];
      b.addEventListener("click", function () { send(c[1]); });
      chipsEl.appendChild(b);
    });
  }

  function scrollDown() { msgsEl.scrollTop = msgsEl.scrollHeight; }

  function addMsg(role, text) {
    var d = document.createElement("div");
    d.className = "dd-m " + role;
    d.textContent = text;           // chỉ dùng textContent, không chèn HTML từ bot
    msgsEl.appendChild(d);
    scrollDown();
    return d;
  }

  /* ---------- Nút Gọi / Zalo / WhatsApp lấy từ chính trang ---------- */
  function pageLink(kind) {
    var list = document.querySelectorAll('a[data-link="' + kind + '"]');
    for (var i = 0; i < list.length; i++) {
      if (root.contains(list[i])) continue;
      var h = list[i].getAttribute("href") || "";
      if (h && h.charAt(0) !== "#") return list[i].href;
    }
    return "";
  }

  function addHandoff() {
    var t = T();
    var wrap = document.createElement("div");
    wrap.className = "dd-hand";
    var p = document.createElement("p");
    p.textContent = t.handoff;
    var row = document.createElement("div");
    [["call", "call", t.call], ["zalo", "zalo", "Zalo"], ["wa", "wa", "WhatsApp"]].forEach(function (k) {
      var href = pageLink(k[0]);
      if (!href) return;
      var a = document.createElement("a");
      a.className = k[1];
      a.href = href;
      a.textContent = k[2];
      a.setAttribute("data-link", k[0]);      // để bộ đếm lượt bấm sẵn có của trang đếm luôn các nút này
      if (k[0] !== "call") { a.target = "_blank"; a.rel = "noopener"; }
      row.appendChild(a);
    });
    if (!row.children.length) return;
    wrap.appendChild(p);
    wrap.appendChild(row);
    msgsEl.appendChild(wrap);
    scrollDown();
  }

  function showTyping() {
    if (typingEl) return;
    typingEl = document.createElement("div");
    typingEl.className = "dd-m bot dd-typing";
    typingEl.innerHTML = '<span class="dd-dots"><i></i><i></i><i></i></span><span class="t"></span>';
    typingEl.querySelector("span.t").textContent = T().typing;
    msgsEl.appendChild(typingEl);
    scrollDown();
  }
  function hideTyping() {
    if (typingEl && typingEl.parentNode) typingEl.parentNode.removeChild(typingEl);
    typingEl = null;
  }

  function cleanReply(text) {
    var handoff = /\[HANDOFF\]/.test(text) || /\[LEAD\]/.test(text);
    var out = String(text || "")
      .replace(/\[LEAD\][\s\S]*?\[\/LEAD\]/g, "")
      .replace(/\[LEAD\][\s\S]*$/g, "")
      .replace(/\[HANDOFF\]/g, "")
      .replace(/\*\*([^*\n]+)\*\*/g, "$1")
      .replace(/^#{1,6}\s+/gm, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    return { text: out, handoff: handoff };
  }

  /* ---------- Gửi tin ---------- */
  function setBusy(v) {
    busy = v;
    sendBtn.disabled = v;
    input.disabled = v;
  }

  // Tách một đoạn dài thành các đoạn ngắn (khoảng 1 đến 2 câu) để đọc tự nhiên như tin nhắn
  function splitLong(text) {
    text = String(text || "").trim();
    if (!text) return [];
    if (text.length <= 240) return [text];
    var sentences = [], start = 0, i, ch;
    for (i = 0; i < text.length; i++) {
      ch = text.charAt(i);
      if ((ch === "." || ch === "!" || ch === "?" || ch === "\u2026") && (i + 1 === text.length || /\s/.test(text.charAt(i + 1)))) {
        sentences.push(text.slice(start, i + 1).trim());
        start = i + 1;
      }
    }
    if (start < text.length) sentences.push(text.slice(start).trim());
    var out = [], cur = "";
    sentences.forEach(function (p) {
      if (!p) return;
      if (cur && (cur + " " + p).length > 200) { out.push(cur); cur = p; }
      else cur = cur ? cur + " " + p : p;
    });
    if (cur) out.push(cur);
    return out;
  }

  /**
   * Hiện câu trả lời thành từng tin nhắn ngắn nối tiếp nhau, như người đang gõ:
   * đoạn đầu hiện ngay khi có, các đoạn sau cách nhau một nhịp ngắn (chỉ chờ thêm nếu máy chủ viết nhanh hơn nhịp đó).
   */
  function createPlayer() {
    var queue = [], ended = false, wake = null, shown = [], lastAt = 0, tt = null;
    function notify() { if (wake) { var w = wake; wake = null; w(); } }
    var finished = new Promise(function (resolve) {
      function step() {
        clearTimeout(tt);
        if (!queue.length) {
          if (ended) { hideTyping(); return resolve(); }
          wake = step;
          if (shown.length) tt = setTimeout(showTyping, 350);   // báo "đang gõ" nếu đoạn tiếp theo chưa tới
          return;
        }
        var seg = queue.shift();
        var wait = shown.length ? Math.max(0, Math.min(900, 350 + seg.length * 6) - (Date.now() - lastAt)) : 0;
        if (wait > 0) { showTyping(); setTimeout(reveal, wait); } else { reveal(); }
        function reveal() {
          hideTyping();
          addMsg("bot", seg);
          shown.push(seg);
          lastAt = Date.now();
          step();
        }
      }
      step();
    });
    return {
      push: function (seg) { splitLong(seg).forEach(function (x) { queue.push(x); }); notify(); },
      end: function () { ended = true; notify(); },
      done: finished,
      text: function () { return shown.join("\n\n"); }
    };
  }

  function send(text) {
    text = String(text || "").trim();
    if (!text || busy) return;
    if (text.length > MAX_CHARS) text = text.slice(0, MAX_CHARS);
    if (chipsEl) { chipsEl.parentNode && chipsEl.parentNode.removeChild(chipsEl); chipsEl = null; }
    history.push({ role: "user", content: text });
    addMsg("user", text);
    input.value = "";
    autoGrow();
    setBusy(true);
    showTyping();
    saveHistory();

    var player = createPlayer();
    var handoff = false;
    ask(text, player).then(function (res) {
      handoff = !!(res && res.handoff);
      player.end();
      return player.done;
    }).then(function () {
      var said = player.text();
      if (!said) { addMsg("bot", T().errGeneric); handoff = true; }
      else history.push({ role: "assistant", content: said });
      if (handoff) addHandoff();
      saveHistory();
    }, function (err) {
      player.end();
      return player.done.then(function () {
        var t = T();
        var msg = err && err.code === "rate_limited" ? t.errRate : (err && err.code === "bot_off" ? t.errOff : t.errGeneric);
        if (player.text()) history.push({ role: "assistant", content: player.text() });
        addMsg("bot", msg);
        addHandoff();
        saveHistory();
      });
    }).then(function () {
      setBusy(false);
      if (!isMobile()) input.focus();
    });
  }

  // Đưa một đoạn văn đầy đủ vào hàng đợi, tách theo dòng trống
  function pushText(player, full) {
    var c = cleanReply(full);
    c.text.split(/\n{2,}/).forEach(function (seg) { if (seg.trim()) player.push(seg.trim()); });
    return c.handoff;
  }

  function ask(text, player) {
    if (MOCK) return mockAsk(text, player);
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 35000);
    return fetch(API, {
      method: "POST",
      // text/plain là kiểu "đơn giản" nên trình duyệt không phải gửi thêm một lượt hỏi quyền (preflight) trước, đỡ chậm hơn. Worker vẫn đọc như JSON.
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify({ messages: history.slice(-10), lang: pageLang(), loc: pageLoc(), page: location.pathname, stream: true }),
      signal: ctl.signal
    }).then(function (r) {
      var ct = r.headers.get("content-type") || "";
      if (r.ok && /ndjson/i.test(ct) && r.body && r.body.getReader) return readStream(r, player);
      // Máy chủ cũ hoặc báo lỗi: trả JSON một lần, vẫn hiện thành từng đoạn
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok || !data || typeof data.reply !== "string") {
          var e = new Error("chat " + r.status);
          e.code = data && data.error;
          throw e;
        }
        var h = pushText(player, data.reply);
        return { handoff: !!data.handoff || h };
      });
    }).then(function (v) { clearTimeout(timer); return v; }, function (e) { clearTimeout(timer); throw e; });
  }

  // Nhận từng dòng JSON do Worker gửi: {"seg":"..."} cho mỗi đoạn, {"done":true,"handoff":...} khi xong, {"error":"..."} khi lỗi
  function readStream(r, player) {
    var reader = r.body.getReader(), dec = new TextDecoder(), buf = "", handoff = false;
    function handle(line) {
      line = line.trim();
      if (!line) return;
      var o;
      try { o = JSON.parse(line); } catch (e) { return; }
      if (typeof o.seg === "string") {
        var c = cleanReply(o.seg);
        if (c.handoff) handoff = true;
        if (c.text) player.push(c.text);
      } else if (o.done) {
        if (o.handoff) handoff = true;
      } else if (o.error) {
        var err = new Error("stream " + o.error);
        err.code = o.error;
        throw err;
      }
    }
    return (function pump() {
      return reader.read().then(function (res) {
        if (res.done) { if (buf) handle(buf); return { handoff: handoff }; }
        buf += dec.decode(res.value, { stream: true });
        var i;
        while ((i = buf.indexOf("\n")) !== -1) { handle(buf.slice(0, i)); buf = buf.slice(i + 1); }
        return pump();
      });
    })();
  }

  /* ---------- Chế độ giả lập: chỉ để xem giao diện, KHÔNG gọi Claude ---------- */
  function mockAsk(text, player) {
    var l = pageLang();
    var demo = { vi: "(Bản demo) ", en: "(Demo) ", ru: "(Демо) " }[l];
    var price = /giá|bao nhiêu|price|how much|сколько|стоим/i.test(text);
    var parts = price ? {
      vi: ["Tour lặn trải nghiệm ở Phú Quốc là 110 USD, còn lặn giải trí là 100 USD.", "Giá Nha Trang đang cập nhật, bạn vui lòng liên hệ trực tiếp nhé."],
      en: ["Try scuba in Phu Quoc is 110 USD and fun dive is 100 USD.", "Nha Trang prices are being updated, please contact us directly."],
      ru: ["Пробное погружение на Фукуоке стоит 110 USD, фан-дайвинг 100 USD.", "Цены в Нячанге обновляются, свяжитесь с нами напрямую."]
    }[l] : {
      vi: ["Mình chưa chắc về điều này.", "Bạn vui lòng liên hệ trực tiếp để được hỗ trợ nhé."],
      en: ["I'm not sure about that.", "Please contact us directly for help."],
      ru: ["Я не уверен в этом.", "Пожалуйста, свяжитесь с нами напрямую."]
    }[l];
    return new Promise(function (ok) {
      var i = 0;
      (function next() {
        setTimeout(function () {
          player.push(i === 0 ? demo + parts[i] : parts[i]);
          i++;
          if (i < parts.length) next(); else ok({ handoff: true });
        }, i === 0 ? 600 : 250);
      })();
    });
  }

  /* ---------- Lưu tạm hội thoại trong tab (mất khi đóng tab) ---------- */
  function saveHistory() {
    try { sessionStorage.setItem(STORE_KEY, JSON.stringify(history.slice(-10))); } catch (e) {}
  }
  function restoreHistory() {
    try {
      var raw = sessionStorage.getItem(STORE_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) return;
      arr.forEach(function (m) {
        if (m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string") {
          history.push({ role: m.role, content: m.content });
          addMsg(m.role === "user" ? "user" : "bot", m.content);
        }
      });
    } catch (e) {}
  }

  /* ---------- Mở, đóng, bàn phím ---------- */
  function isMobile() { return window.innerWidth < 700; }

  function fitToViewport() {
    if (panel.hidden) return;
    var vv = window.visualViewport;
    if (isMobile() && vv) {
      panel.style.top = Math.round(vv.offsetTop + 8) + "px";
      panel.style.bottom = "auto";
      panel.style.height = Math.round(vv.height - 16) + "px";
    } else {
      panel.style.top = panel.style.bottom = panel.style.height = "";
    }
  }

  var warmed = false;
  function warmUp() {
    // Khi khách mở chat: mở sẵn kết nối và nạp sẵn dữ liệu bot bên Worker, để tin đầu tiên trả lời nhanh hơn
    if (warmed || MOCK) return;
    warmed = true;
    try { fetch(API.replace(/\/api\/chat\/?$/, "/api/ping"), { mode: "cors", cache: "no-store" }).catch(function () {}); } catch (e) {}
  }

  function openChat() {
    warmUp();
    panel.hidden = false;
    bubble.hidden = true;
    bubble.setAttribute("aria-expanded", "true");
    fitToViewport();
    scrollDown();
    if (!isMobile()) input.focus();
  }
  function closeChat() {
    panel.hidden = true;
    bubble.hidden = false;
    bubble.setAttribute("aria-expanded", "false");
    placeBubble();
    bubble.focus();
  }

  function autoGrow() {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 110) + "px";
  }

  bubble.addEventListener("click", openChat);
  closeBtn.addEventListener("click", closeChat);
  sendBtn.addEventListener("click", function () { send(input.value); });
  input.addEventListener("input", autoGrow);
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      send(input.value);
    }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !panel.hidden) closeChat();
  });

  window.addEventListener("resize", function () { placeBubble(); fitToViewport(); });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", fitToViewport);
    window.visualViewport.addEventListener("scroll", fitToViewport);
  }
  var dockEl = document.querySelector(".dock");
  if (dockEl && window.ResizeObserver) new ResizeObserver(placeBubble).observe(dockEl);

  // Trang đổi ngôn ngữ hoặc điểm lặn giữa chừng: khung chat cập nhật theo
  new MutationObserver(applyLang).observe(document.documentElement, { attributes: true, attributeFilter: ["data-lang", "lang"] });

  /* ---------- Khởi tạo ---------- */
  greetEl = document.createElement("div");
  greetEl.className = "dd-m bot";
  msgsEl.appendChild(greetEl);
  chipsEl = document.createElement("div");
  chipsEl.className = "dd-chips";
  msgsEl.appendChild(chipsEl);
  restoreHistory();
  if (history.length && chipsEl) { chipsEl.parentNode.removeChild(chipsEl); chipsEl = null; }
  // đưa lời chào lên đầu danh sách dù đã khôi phục tin cũ
  msgsEl.insertBefore(greetEl, msgsEl.firstChild);
  applyLang();
  placeBubble();
  setTimeout(placeBubble, 300);
  setTimeout(placeBubble, 1200);
})();
