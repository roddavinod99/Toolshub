/* ==========================================================================
   DevstackIO Tools — Checklist Generator
   Build checklists with items, status tracking and progress percentage.
   Checklists can be saved locally and copied as Markdown or plain text.
   Everything runs in this tab. Nothing is uploaded.
   ========================================================================== */

(function () {
  "use strict";

  function escAttr(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function escText(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  /* -------------------------------------------------------------- render */

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Checklist</b></div>' +
      '<div class="pane-b">' +

      '<div class="field">' +
      '<label class="lbl" for="cl-title"><span>title</span></label>' +
      '<input class="inp" id="cl-title" type="text" spellcheck="false" autocomplete="off" ' +
      'value="Weekly Checklist" placeholder="Checklist title">' +
      '</div>' +

      '<div class="field" id="cl-items-field" style="margin-top:14px">' +
      '<div class="lbl"><span>items</span></div>' +
      '<div id="cl-items"></div>' +
      '<div class="btn-row" style="margin-top:8px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="cl-add-item">add item</button>' +
      '</div>' +
      '</div>' +

      '<div class="samples" style="margin-top:14px">' +
      '<button class="chip" type="button" data-cl-sample="travel">travel</button>' +
      '<button class="chip" type="button" data-cl-sample="meeting">meeting</button>' +
      '</div>' +

      '</div>' +
      "</div>" +

      '<div class="pane">' +
      '<div class="pane-h"><b>Progress</b><span id="cl-stat" class="dat">0%</span></div>' +
      '<div class="pane-b">' +

      '<div id="cl-preview"></div>' +

      '<div class="statgrid" style="margin-top:14px">' +
      '<div class="stat"><b id="cl-stat-total">0</b><span>items</span></div>' +
      '<div class="stat"><b id="cl-stat-done">0</b><span>completed</span></div>' +
      '<div class="stat"><b id="cl-stat-pct">0%</b><span>complete</span></div>' +
      '</div>' +

      '<div class="note">Check items off to track progress. Your checklist is stored in this browser.</div>' +

      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn btn--quiet btn--sm" type="button" id="cl-copy">copy as markdown</button>' +
      '<button class="btn btn--quiet btn--sm" type="button" id="cl-copy-text">copy as text</button>' +
      '</div>' +

      '</div>' +
      "</div>" +
      "</div>";

    var el = {
      title: root.querySelector("#cl-title"),
      items: root.querySelector("#cl-items"),
      preview: root.querySelector("#cl-preview"),
      stat: root.querySelector("#cl-stat"),
      statTotal: root.querySelector("#cl-stat-total"),
      statDone: root.querySelector("#cl-stat-done"),
      statPct: root.querySelector("#cl-stat-pct"),
      addItem: root.querySelector("#cl-add-item"),
      copy: root.querySelector("#cl-copy"),
      copyText: root.querySelector("#cl-copy-text")
    };

    /* ------------------------------------------------------------- state */

    var state = {
      title: "Weekly Checklist",
      items: []
    };

    function saveState() {
      try {
        localStorage.setItem("tb-cl-" + clId, JSON.stringify(state));
      } catch (e) {
        /* localStorage unavailable, ignore */
      }
    }

    function loadState() {
      try {
        var saved = localStorage.getItem("tb-cl-" + clId);
        if (saved) state = JSON.parse(saved);
      } catch (e) {
        /* ignore */
      }
    }

    var clId = "default";

    function renderItems() {
      var html = "";
      state.items.forEach(function (item, index) {
        var checked = item.done ? " checked" : "";
        var textClass = item.done ? " cl-done" : "";
        html +=
          '<div class="field cl-item" id="cl-item-' + index + '">' +
          '<div class="lbl" style="display:flex;align-items:center;gap:10px">' +
          '<input type="checkbox" id="cl-chk-' + index + '"' + checked + '>' +
          '<span class="cl-text' + textClass + '">' + escAttr(item.text) + '</span>' +
          '</div>' +
          '<button class="btn btn--quiet btn--sm" type="button" id="cl-del-' + index + '">remove</button>' +
          '</div>';
      });
      el.items.innerHTML = html;

      state.items.forEach(function (_, index) {
        var chk = document.getElementById("cl-chk-" + index);
        if (chk) {
          chk.addEventListener("change", function () {
            state.items[index].done = chk.checked;
            saveState();
            computeStats();
            renderItems();
          });
        }
        var btn = document.getElementById("cl-del-" + index);
        if (btn) {
          btn.addEventListener("click", function () {
            state.items.splice(index, 1);
            saveState();
            renderItems();
            computeStats();
          });
        }
      });
    }

    function addItem() {
      var text = prompt("Item text:");
      if (!text || !text.trim()) return;
      state.items.push({ text: text.trim(), done: false });
      saveState();
      renderItems();
      computeStats();
    }

    function computeStats() {
      var total = state.items.length;
      var done = state.items.filter(function (i) { return i.done; }).length;
      var pct = total === 0 ? 0 : Math.round((done / total) * 100);

      el.statTotal.textContent = total;
      el.statDone.textContent = done;
      el.statPct.textContent = pct + "%";
      el.stat.textContent = pct + "%";

      renderPreview();
    }

    function renderPreview() {
      var html = "";
      state.items.forEach(function (item) {
        var checked = item.done ? "[x]" : "[ ]";
        var textClass = item.done ? " cl-done" : "";
        html +=
          '<div class="field cl-item-preview">' +
          '<span class="cl-text' + textClass + '">' + escAttr(item.text) + '</span>' +
          '<span class="cl-box">' + checked + '</span>' +
          '</div>';
      });
      el.preview.innerHTML = html || '<div class="cl-empty">No items yet. Add some items to get started.</div>';
    }

    /* ------------------------------------------------------------- events */

    el.title.addEventListener("input", function () {
      state.title = el.title.value;
      saveState();
    });

    el.addItem.addEventListener("click", function () {
      addItem();
    });

    el.copy.addEventListener("click", function () {
      if (state.items.length === 0) {
        TK.toast("No items to copy");
        return;
      }
      var lines = ["# " + escText(state.title), ""];
      state.items.forEach(function (item) {
        lines.push((item.done ? "- [x] " : "- [ ] ") + escText(item.text));
      });
      TK.copyFrom(el.copy, lines.join("\n"));
    });

    el.copyText.addEventListener("click", function () {
      if (state.items.length === 0) {
        TK.toast("No items to copy");
        return;
      }
      var lines = [state.title, "==========", ""];
      state.items.forEach(function (item) {
        lines.push((item.done ? "[x] " : "[ ] ") + escText(item.text));
      });
      TK.copyFrom(el.copyText, lines.join("\n"));
    });

    TK.$$("[data-cl-sample]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var name = btn.getAttribute("data-cl-sample");
        if (name === "travel") {
          state.items = [
            { text: "Book flights", done: false },
            { text: "Reserve hotel", done: false },
            { text: "Pack passport", done: false },
            { text: "Arrange transport", done: false }
          ];
        } else if (name === "meeting") {
          state.items = [
            { text: "Book meeting room", done: false },
            { text: "Send invitations", done: false },
            { text: "Prepare agenda", done: false },
            { text: "Test AV equipment", done: false }
          ];
        }
        saveState();
        renderItems();
        computeStats();
      });
    });

    /* Initialise */
    loadState();
    renderItems();
    computeStats();
  }

  render.about =
    "<p><b>What it does.</b> Create checklists with items you can check off "
    + "as you complete them. Progress is shown as a percentage and tracked in "
    + "this browser so your list persists between visits.</p>"
    + "<p><b>Features.</b> Add and remove items, toggle completion, copy as "
    + "Markdown or plain text, and load sample checklists for travel or "
    + "meetings.</p>"
    + "<p><b>Privacy.</b> Your checklist is stored in this browser\u2019s local "
    + "storage. Nothing is uploaded or stored on a server.</p>";

  TK.mount("checklist", render);
})();
