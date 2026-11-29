/* ==========================================================================
   Devstackio Tools — HTTP Status Reference
   Every status code there is, what it means, what to do about it and where
   it is written down.
   ========================================================================== */

(function () {
  "use strict";

  /* code, name, meaning, what to do about it, where it is written */
  var CODES = [
    [100, "Continue", "The server has read the request headers and the client should go ahead and send the body.", "Send the body. Nothing else is expected.", "RFC 9110 15.2.1", ""],
    [101, "Switching Protocols", "The server is switching to the protocol the client asked for in the upgrade header.", "The connection now speaks the new protocol, usually a websocket.", "RFC 9110 15.2.2", ""],
    [102, "Processing", "The server has accepted the request but has not finished it.", "Wait. A webdav client polls for the result.", "RFC 2518 10.1", ""],
    [103, "Early Hints", "The server sends links before the final response, so the client can start fetching them.", "Nothing to do. It is a hint.", "RFC 8297 2", ""],

    [200, "OK", "The request worked. The body holds the result, if there is one.", "Read the body. Check the cache headers if it was expensive to produce.", "RFC 9110 15.3.1", "GET /articles/42 HTTP/1.1\nHost: example.com\nAccept: application/json\n\nHTTP/1.1 200 OK\nContent-Type: application/json\nContent-Length: 27\nCache-Control: max-age=60\n\n{\"id\":42,\"title\":\"Rules\"}"],
    [201, "Created", "The request worked and a new resource was made. The location header says where it is.", "Keep the URL from the location header. Do not guess it.", "RFC 9110 15.3.2", "POST /articles HTTP/1.1\nHost: example.com\nContent-Type: application/json\nContent-Length: 18\n\n{\"title\":\"Rules\"}\n\nHTTP/1.1 201 Created\nLocation: /articles/43\nContent-Type: application/json\n\n{\"id\":43,\"title\":\"Rules\"}"],
    [202, "Accepted", "The request was accepted for processing but has not finished.", "Do not expect the result now. Poll, or let a webhook tell you.", "RFC 9110 15.3.3", "POST /exports HTTP/1.1\nHost: example.com\n\nHTTP/1.1 202 Accepted\nContent-Type: application/json\nRetry-After: 5\n\n{\"job\":\"exp-9\",\"status\":\"queued\"}"],
    [203, "Non-Authoritative Information", "The body was changed by a proxy on the way back, so it is not quite what the origin sent.", "Treat the body as a transformed version, not the original.", "RFC 9110 15.3.4", ""],
    [204, "No Content", "The request worked and there is deliberately no body.", "Do not read a body. A 204 must not have one.", "RFC 9110 15.3.5", "DELETE /articles/42 HTTP/1.1\nHost: example.com\n\nHTTP/1.1 204 No Content\nDate: Tue, 21 Oct 2026 10:00:00 GMT"],
    [205, "Reset Content", "The request worked and the client should reset the view that sent it.", "Clear the form and start again.", "RFC 9110 15.3.6", ""],
    [206, "Partial Content", "The server is sending part of the resource, as asked for by the range header.", "Join the pieces. The content range header says which piece this is.", "RFC 9110 15.3.7", "GET /movie.mp4 HTTP/1.1\nHost: example.com\nRange: bytes=0-1023\n\nHTTP/1.1 206 Partial Content\nContent-Range: bytes 0-1023/40960\nContent-Length: 1024\n\n..."],
    [207, "Multi-Status", "The body holds several status codes, one for each operation in a webdav batch.", "Read the body to see which operations worked.", "RFC 4918 11", ""],
    [208, "Already Reported", "The members of a webdav binding have already been listed in an earlier response.", "Nothing to do.", "RFC 5842 6", ""],
    [226, "IM Used", "The server fulfilled the request and the response is the result of an instance manipulation.", "Read the body as an im result.", "RFC 3229 10", ""],

    [300, "Multiple Choices", "There is more than one version of the resource and the client has to pick.", "Offer the choices, or pick one yourself if you know which.", "RFC 9110 15.4.1", ""],
    [301, "Moved Permanently", "The resource has a new address for good. Update your links.", "Change the link. Search engines treat this as a signal to move the page.", "RFC 9110 15.4.2", "GET /old-page HTTP/1.1\nHost: example.com\n\nHTTP/1.1 301 Moved Permanently\nLocation: https://example.com/new-page\nContent-Length: 0"],
    [302, "Found", "The resource is somewhere else for now. The client is free to keep using the old address.", "Follow the location header. For a post, ask for a get instead.", "RFC 9110 15.4.3", "GET /dashboard HTTP/1.1\nHost: example.com\n\nHTTP/1.1 302 Found\nLocation: /login"],
    [303, "See Other", "The answer is at another address and the client should fetch it with a get.", "Follow the location header with a get, whatever the original method was.", "RFC 9110 15.4.4", "POST /orders HTTP/1.1\nHost: example.com\n\nHTTP/1.1 303 See Other\nLocation: /orders/99"],
    [304, "Not Modified", "The cached copy is still good, so there is no body.", "Use the cached copy. Do not overwrite it.", "RFC 9110 15.4.5", "GET /app.js HTTP/1.1\nHost: example.com\nIf-None-Match: \"a1b2\"\n\nHTTP/1.1 304 Not Modified\nETag: \"a1b2\"\nCache-Control: max-age=600"],
    [305, "Use Proxy", "The resource must be fetched through the proxy named in the header.", "Follow it, but the code is deprecated and most servers drop it.", "RFC 9110 15.4.6", ""],
    [306, "Switch Proxy", "Reserved and never sent by any server.", "Nothing to do.", "RFC 9110 15.4.7", ""],
    [307, "Temporary Redirect", "The resource is at another address for now, and the method and body are kept.", "Follow the location header with the same method.", "RFC 9110 15.4.8", "POST /orders HTTP/1.1\nHost: example.com\nContent-Length: 10\n\n{\"qty\":2}\n\nHTTP/1.1 307 Temporary Redirect\nLocation: https://eu.example.com/orders"],
    [308, "Permanent Redirect", "The resource has moved for good and the method and body are kept.", "Update the link and keep sending the same method.", "RFC 7538 3", ""],

    [400, "Bad Request", "The server cannot accept the request. The syntax or the parameters are wrong.", "Fix the request. The body often says which part is wrong.", "RFC 9110 15.5.1", "GET /search?q= HTTP/1.1\nHost: example.com\n\nHTTP/1.1 400 Bad Request\nContent-Type: application/json\n\n{\"error\":\"q is required\"}"],
    [401, "Unauthorized", "The request needs credentials that were not sent or were not accepted.", "Send the credentials. The www-authenticate header says how.", "RFC 9110 15.5.2", "GET /account HTTP/1.1\nHost: example.com\n\nHTTP/1.1 401 Unauthorized\nWWW-Authenticate: Bearer realm=\"api\"\nContent-Type: application/json\n\n{\"error\":\"token missing\"}"],
    [402, "Payment Required", "Reserved for future use in digital payment schemes.", "Nothing to do.", "RFC 9110 15.5.3", ""],
    [403, "Forbidden", "The server understood the request and refuses it. Logging in would not help.", "Do not retry. Ask for permission or use a different account.", "RFC 9110 15.5.4", "GET /admin HTTP/1.1\nHost: example.com\nCookie: session=abc\n\nHTTP/1.1 403 Forbidden\nContent-Type: application/json\n\n{\"error\":\"admin only\"}"],
    [404, "Not Found", "There is nothing at that address. The server may not want to say more.", "Check the address. For a search, offer the alternatives.", "RFC 9110 15.5.5", "GET /articles/999 HTTP/1.1\nHost: example.com\n\nHTTP/1.1 404 Not Found\nContent-Type: application/json\n\n{\"error\":\"no article with id 999\"}"],
    [405, "Method Not Allowed", "The address exists but not for that method. The allow header lists the methods that work.", "Use a method from the allow header.", "RFC 9110 15.5.6", "DELETE /articles/42 HTTP/1.1\nHost: example.com\n\nHTTP/1.1 405 Method Not Allowed\nAllow: GET, PUT\nContent-Type: application/json\n\n{\"error\":\"use PUT\"}"],
    [406, "Not Acceptable", "The server cannot produce any of the formats the accept header asked for.", "Relax the accept header or ask for a format that exists.", "RFC 9110 15.5.7", ""],
    [407, "Proxy Authentication Required", "The proxy needs credentials before it will pass the request on.", "Give the proxy the credentials it wants.", "RFC 9110 15.5.8", ""],
    [408, "Request Timeout", "The client was too slow and the server gave up waiting.", "Send the request again. A slow network is the usual cause.", "RFC 9110 15.5.9", ""],
    [409, "Conflict", "The request cannot be carried out because it clashes with the current state.", "Read the body. Often you have to fetch the current state first.", "RFC 9110 15.5.10", "PUT /profile HTTP/1.1\nHost: example.com\nIf-Match: \"v3\"\nContent-Type: application/json\n\n{\"name\":\"Ada\"}\n\nHTTP/1.1 409 Conflict\nContent-Type: application/json\n\n{\"error\":\"profile changed since you read it\",\"current\":\"v4\"}"],
    [410, "Gone", "The resource used to be here and has been deliberately removed.", "Stop asking for it. A 404 would hide that it once existed.", "RFC 9110 15.5.11", "GET /articles/7 HTTP/1.1\nHost: example.com\n\nHTTP/1.1 410 Gone\nContent-Type: application/json\n\n{\"error\":\"this article was deleted\"}"],
    [411, "Length Required", "The server refuses the request because it has no content length.", "Send a content length header.", "RFC 9110 15.5.12", ""],
    [412, "Precondition Failed", "The condition in the if-match or if-unmodified-since header was not met.", "Fetch the resource again and redo the change.", "RFC 9110 15.5.13", ""],
    [413, "Content Too Large", "The body is larger than the server is willing to read.", "Send a smaller body, or upload the file in pieces.", "RFC 9110 15.5.14", "POST /upload HTTP/1.1\nHost: example.com\nContent-Length: 900000000\n\n..."],
    [414, "URI Too Long", "The address is longer than the server will look at.", "Shorten the address, or send the detail in the body.", "RFC 9110 15.5.15", ""],
    [415, "Unsupported Media Type", "The server does not accept the format of the body.", "Send a content type the server supports.", "RFC 9110 15.5.16", "POST /upload HTTP/1.1\nHost: example.com\nContent-Type: application/x-msdownload\n\n..."],
    [416, "Range Not Satisfiable", "The range asked for lies outside the file.", "Ask for a range that exists, or for the whole file.", "RFC 9110 15.5.17", ""],
    [417, "Expectation Failed", "The expectation in the expect header cannot be met.", "Remove the expect header.", "RFC 9110 15.5.18", ""],
    [418, "I'm a teapot", "An April fools joke from 1998, kept because it is in the standard.", "Nothing to do, but do not put it in production code.", "RFC 2324 2.3", "GET /coffee HTTP/1.1\nHost: example.com\n\nHTTP/1.1 418 I'm a teapot\nContent-Type: text/plain\n\nI'm a teapot."],
    [421, "Misdirected Request", "The request reached a server that cannot answer it for that address.", "Send the request to the host the connection was made for.", "RFC 9110 15.5.22", ""],
    [422, "Unprocessable Content", "The syntax was fine but the values in it are not acceptable.", "Fix the values. The body usually names the field.", "RFC 9110 15.5.21", "POST /orders HTTP/1.1\nHost: example.com\nContent-Type: application/json\n\n{\"qty\":0}\n\nHTTP/1.1 422 Unprocessable Content\nContent-Type: application/json\n\n{\"error\":\"qty must be at least 1\",\"field\":\"qty\"}"],
    [423, "Locked", "The resource is locked, usually by a webdav client.", "Wait for the lock to be released.", "RFC 4918 11.3", ""],
    [424, "Failed Dependency", "The action failed because another action it depends on failed.", "Fix the other failure first.", "RFC 4918 11.4", ""],
    [425, "Too Early", "The server will not process a request that was replayed.", "Do not send early data. Use 0-rtt only where it is safe.", "RFC 8470 5.2", ""],
    [426, "Upgrade Required", "The server will only speak this over a newer protocol.", "Upgrade the connection, usually to TLS 1.3 or HTTP/2.", "RFC 9110 15.5.22", ""],
    [428, "Precondition Required", "The server refuses the request because it carried no condition.", "Send if-match or if-unmodified-since.", "RFC 6585 3", ""],
    [429, "Too Many Requests", "The client has sent too many requests and is being held back.", "Slow down and wait for the retry-after header.", "RFC 6585 4", "GET /search HTTP/1.1\nHost: example.com\n\nHTTP/1.1 429 Too Many Requests\nRetry-After: 30\nContent-Type: application/json\n\n{\"error\":\"slow down\"}"],
    [431, "Request Header Fields Too Large", "The headers are too big for the server to read.", "Send fewer or smaller headers, such as cookies.", "RFC 9110 15.5.23", ""],
    [451, "Unavailable For Legal Reasons", "The server refuses the request for legal reasons, such as a court order.", "Nothing to do. This is a deliberate block.", "RFC 7725 3", ""],

    [500, "Internal Server Error", "The server hit an unexpected condition and cannot answer.", "Retry once. Then look in the server log.", "RFC 9110 15.6.1", "GET /checkout HTTP/1.1\nHost: example.com\n\nHTTP/1.1 500 Internal Server Error\nContent-Type: application/json\n\n{\"error\":\"something went wrong\"}"],
    [501, "Not Implemented", "The server does not support the method or the feature the request asked for.", "Do not retry. Use a different method or server.", "RFC 9110 15.6.2", ""],
    [502, "Bad Gateway", "A server in front of the server sent back something invalid.", "Retry, with a backoff. The upstream server is the problem.", "RFC 9110 15.6.3", "GET / HTTP/1.1\nHost: example.com\n\nHTTP/1.1 502 Bad Gateway\nContent-Type: text/html\n\n<html><body>502 Bad Gateway</body></html>"],
    [503, "Service Unavailable", "The server is down for maintenance or is overloaded.", "Wait for the retry-after header and try again.", "RFC 9110 15.6.4", "GET / HTTP/1.1\nHost: example.com\n\nHTTP/1.1 503 Service Unavailable\nRetry-After: 120\nContent-Type: text/html\n\n<html><body>Back soon</body></html>"],
    [504, "Gateway Timeout", "A server in front of the server did not get an answer in time.", "Retry. The upstream server is slow or stuck.", "RFC 9110 15.6.5", ""],
    [505, "HTTP Version Not Supported", "The server does not speak the version of http in the request line.", "Use a version the server supports.", "RFC 9110 15.6.6", ""],
    [506, "Variant Also Negotiates", "The server found a variant that also fails to negotiate.", "Ask for a different variant.", "RFC 2295 8.1", ""],
    [507, "Insufficient Storage", "The server has no room for the resource, in a webdav context.", "Free some space or use a different server.", "RFC 4918 11.5", ""],
    [508, "Loop Detected", "The server hit an infinite loop while processing the request.", "The request is the problem. Check for a cycle.", "RFC 5842 7", ""],
    [510, "Not Extended", "Further extensions to the request were expected and refused.", "Remove the extension, or negotiate it.", "RFC 2774 7", ""],
    [511, "Network Authentication Required", "The client must authenticate to get on the network, as a captive portal does.", "Sign in to the network and try again.", "RFC 6585 5", ""]
  ];

  var CLASSES = [
    { key: "1", label: "1xx", name: "informational" },
    { key: "2", label: "2xx", name: "success" },
    { key: "3", label: "3xx", name: "redirection" },
    { key: "4", label: "4xx", name: "client error" },
    { key: "5", label: "5xx", name: "server error" }
  ];

  function render(root) {
    root.innerHTML =
      '<div class="wb wb--split">' +
      '<div class="pane">' +
      '<div class="pane-h"><b>Filter</b><span id="hs-count" class="dat">—</span></div>' +
      '<div class="pane-b">' +
      '<div class="field">' +
      '<label class="lbl" for="hs-search"><span>search</span></label>' +
      '<input class="inp" id="hs-search" type="text" value="" spellcheck="false" autocomplete="off" ' +
      'placeholder="not found, redirect, 5xx">' +
      "</div>" +
      '<div class="field">' +
      '<div class="lbl"><span>class</span></div>' +
      '<div class="seg" id="hs-classes">' +
      '<button type="button" data-class="" aria-pressed="true">all</button>' +
      CLASSES.map(function (c) {
        return '<button type="button" data-class="' + c.key + '" aria-pressed="false">' + c.label + "</button>";
      }).join("") +
      "</div>" +
      '<p class="hint" id="hs-hint">—</p>' +
      "</div>" +
      "</div>" +
      "</div>" +
      '<div class="pane">' +
      '<div class="pane-h"><b>Status codes</b><span id="hs-class-name" class="dat">all classes</span></div>' +
      '<div class="pane-b">' +
      '<div class="tbl-wrap"><table class="tbl tbl--tight"><thead><tr>' +
      "<th>code</th><th>name</th><th>meaning</th>" +
      "</tr></thead><tbody id=\"hs-rows\"></tbody></table></div>" +
      "</div>" +
      '<div class="pane-h"><b>Detail</b><span id="hs-detail-code" class="dat">—</span></div>' +
      '<div class="pane-b"><div id="hs-detail">—</div></div>' +
      "</div>" +
      "</div>";

    var el = {
      search: root.querySelector("#hs-search"),
      classes: root.querySelector("#hs-classes"),
      hint: root.querySelector("#hs-hint"),
      count: root.querySelector("#hs-count"),
      className: root.querySelector("#hs-class-name"),
      rows: root.querySelector("#hs-rows"),
      detail: root.querySelector("#hs-detail"),
      detailCode: root.querySelector("#hs-detail-code")
    };

    var currentClass = "";
    var selected = null;

    function find(code) {
      for (var i = 0; i < CODES.length; i++) {
        if (CODES[i][0] === code) return CODES[i];
      }
      return null;
    }

    function showDetail(code) {
      var row = find(code);
      if (!row) return;
      selected = code;
      el.detailCode.textContent = code + " " + row[1];
      var html =
        '<div class="out out--big">' + TK.esc(row[1]) + "</div>" +
        '<div class="out-line" style="margin-top:10px"><span>meaning</span>' +
        '<b class="mono" style="max-width:60%">' + TK.esc(row[2]) + "</b></div>" +
        '<div class="out-line"><span>what to do</span>' +
        '<b class="mono" style="max-width:60%">' + TK.esc(row[3]) + "</b></div>" +
        '<div class="out-line"><span>written down in</span>' +
        '<b class="mono">' + TK.esc(row[4]) + "</b></div>" +
        '<button class="copy" type="button" data-copy="code">copy</button>';
      if (row[5]) {
        html +=
          '<div class="lbl" style="margin-top:16px"><span>worked example</span></div>' +
          '<div class="out" style="white-space:pre-wrap">' + TK.esc(row[5]) + "</div>";
      } else {
        html +=
          '<p class="hint" style="margin-top:12px">This code is rare enough that there is no ' +
          "worked example here. The meaning above is the whole of it.</p>";
      }
      el.detail.innerHTML = html;
    }

    function paint() {
      var q = el.search.value.trim().toLowerCase();
      var list = [];
      var i;
      for (i = 0; i < CODES.length; i++) {
        var row = CODES[i];
        var code = String(row[0]);
        var klass = code.charAt(0);
        if (currentClass && klass !== currentClass) continue;
        if (q) {
          var hay = (code + " " + row[1] + " " + row[2] + " " + row[3] + " " + row[4]).toLowerCase();
          if (hay.indexOf(q) < 0) continue;
        }
        list.push(row);
      }

      el.count.textContent = list.length + " of " + CODES.length + " codes";
      if (currentClass) {
        var name = "";
        for (i = 0; i < CLASSES.length; i++) {
          if (CLASSES[i].key === currentClass) name = CLASSES[i].name;
        }
        el.className.textContent = currentClass + "xx " + name;
        el.hint.textContent =
          CLASSES.length
            ? "A " + currentClass + "xx code means the " + name + " is the one that happened."
            : "";
      } else {
        el.className.textContent = "all classes";
        el.hint.textContent =
          "Search the names and meanings, or pick a class. Click any code for the detail.";
      }

      el.rows.innerHTML = list
        .map(function (row) {
          return (
            "<tr><td><button class=\"copy\" type=\"button\" data-code=\"" + row[0] + "\">" + row[0] +
            "</button></td><td>" + TK.esc(row[1]) + "</td><td>" + TK.esc(row[2]) + "</td></tr>"
          );
        })
        .join("");

      if (!list.length) {
        el.rows.innerHTML = '<tr><td colspan="3">no status code matches that</td></tr>';
      }

      if (selected === null || !find(selected)) selected = list.length ? list[0][0] : null;
      if (selected !== null) showDetail(selected);
    }

    var update = TK.debounce(paint, 90);
    el.search.addEventListener("input", update);

    el.classes.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-class]");
      if (!btn) return;
      currentClass = btn.getAttribute("data-class");
      var buttons = TK.$$("button", el.classes);
      buttons.forEach(function (b) {
        b.setAttribute("aria-pressed", b === btn ? "true" : "false");
      });
      paint();
    });

    el.rows.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-code]");
      if (!btn) return;
      showDetail(parseInt(btn.getAttribute("data-code"), 10));
    });

    el.detail.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-copy]");
      if (!btn) return;
      if (btn.getAttribute("data-copy") === "code") TK.copyFrom(btn, String(selected));
    });

    paint();
  }

  render.about =
    "<p><b>What the classes mean.</b> The first digit of a status code is the " +
    "class, and it says who the problem is with. 1xx means the work is under " +
    "way, 2xx that it worked, 3xx that there is another address, 4xx that " +
    "the client got something wrong and 5xx that the server did. A client " +
    "should not retry a 4xx without changing the request; a 5xx is usually " +
    "worth trying again.</p>" +
    "<p><b>Where the numbers come from.</b> The list follows the current " +
    "specification, RFC 9110, with the extensions that have been published " +
    "since: RFC 2518 for webdav, RFC 6585 for the rate limiting and " +
    "precondition codes, RFC 7538 for 308, RFC 7725 for 451 and RFC 2324 " +
    "for the teapot. Where a code has been renamed, the newest name is used " +
    "and the old one is not repeated.</p>" +
    "<p><b>Reading the examples.</b> The worked example shows a real request " +
    "and the response that goes with it, with the headers that matter for " +
    "that code. The blank line between the headers and the body is part of " +
    "the message: it is where HTTP 1.1 separates one from the other.</p>" +
    "<p><b>Privacy.</b> This page is a reference. It makes no requests of its " +
    "own.</p>";

  TK.mount("http-status", render);
})();
