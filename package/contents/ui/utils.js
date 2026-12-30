/*
    SPDX-FileCopyrightText: 2026 Joshua Roman
    SPDX-License-Identifier: GPL-2.0-or-later
*/

// Pure generic helpers (no QML / shell / imports). QML imports this via
// main.qml / adapters; Node tests load it with vm.runInContext.

// RFC 4122 v4 UUID from Math.random. QML's JS engine has no crypto API, so
// this is the best available; used for stable per-conversation request
// identifiers (e.g. the x-opencode-session header), not for security.
function uuidv4() {
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function(c) {
        var r = Math.random() * 16 | 0;
        var v = c === "x" ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

// Host of an http(s) URL, lowercase ("" when unparseable or carrying
// userinfo, backslashes, percent-escapes, whitespace/control chars, or
// malformed port/IPv6).
function hostOf(endpoint) {
    var m = String(endpoint || "").match(/^https?:\/\/([^\/?#]+)/i);
    if (!m) return "";
    var auth = m[1];
    if (/[@\\\s%\x00-\x1f\x7f]/.test(auth)) return "";
    if (auth.charAt(0) === "[") {
        var v6 = auth.match(/^(\[[0-9a-fA-F:.]+\])(?::(\d{1,5}))?$/);
        if (!v6) return "";
        if (v6[2] !== undefined && Number(v6[2]) > 65535) return "";
        return v6[1].toLowerCase();
    }
    var h = auth.match(/^([a-zA-Z0-9._-]+)(?::(\d{1,5}))?$/);
    if (!h) return "";
    if (h[2] !== undefined && Number(h[2]) > 65535) return "";
    return h[1].toLowerCase();
}

// OpenRouter app host: openrouter.ai, www.openrouter.ai, or *.openrouter.ai.
function isOpenRouterHost(host) {
    host = String(host || "").toLowerCase();
    return host === "openrouter.ai" || host === "www.openrouter.ai" ||
           (host.length > 14 && host.slice(-14) === ".openrouter.ai");
}

function isOpenRouterEndpoint(endpoint) {
    return isOpenRouterHost(hostOf(endpoint));
}

// OpenRouter by provider preset name (e.g. "OpenRouter", "openrouter") or by
// endpoint host. Used by the OpenAI-compatible strategies (where a custom
// gateway URL may carry the provider name) and by attribution fallback.
function isOpenRouterProvider(providerName, endpoint) {
    return String(providerName || "").toLowerCase().indexOf("openrouter") !== -1 ||
           isOpenRouterEndpoint(endpoint);
}

// Command Code Provider API host: commandcode.ai or *.commandcode.ai.
function isCommandCodeHost(host) {
    host = String(host || "").toLowerCase();
    return host === "commandcode.ai" ||
           (host.length > 15 && host.slice(-15) === ".commandcode.ai");
}

function isCommandCodeEndpoint(endpoint) {
    return isCommandCodeHost(hostOf(endpoint));
}

function isCommandCodeProvider(providerName, endpoint) {
    var pn = String(providerName || "").toLowerCase().replace(/[\s_-]+/g, "");
    return pn.indexOf("commandcode") !== -1 || isCommandCodeEndpoint(endpoint);
}

// RouterPlus API host: api.routerplus.com.
function isRouterPlusHost(host) {
    return String(host || "").toLowerCase() === "api.routerplus.com";
}

function isRouterPlusEndpoint(endpoint) {
    return isRouterPlusHost(hostOf(endpoint));
}

function isRouterPlusProvider(providerName, endpoint) {
    var pn = String(providerName || "").toLowerCase().replace(/[\s_-]+/g, "");
    return pn.indexOf("routerplus") !== -1 || isRouterPlusEndpoint(endpoint);
}

var APP_ATTRIBUTION_URL = "https://github.com/joshuaeroman/plasmallm";
var APP_ATTRIBUTION_TITLE = "PlasmaLLM";
var APP_ATTRIBUTION_SLUG = "plasmallm";

// Registry of providers that support app-attribution headers (app identity
// only, never conversation content). Each entry's pure `attribution(ctx)`
// callback inspects `ctx` ({ host, providerName, endpoint, opts,
// allowNameFallback }) and returns a { "Header-Name": "value" } map or null,
// so both XMLHttpRequest and shell curl transports (e.g. TTS) consume it
// uniformly without separate top-level host helpers.
var ATTRIBUTION_PROVIDERS = [
    {
        id: "openrouter",
        name: "OpenRouter",
        attribution: function(ctx) {
            if (!isOpenRouterHost(ctx.host) &&
                !(ctx.allowNameFallback && isOpenRouterProvider(ctx.providerName, "")))
                return null;
            return {
                "HTTP-Referer": APP_ATTRIBUTION_URL,
                "X-OpenRouter-Title": APP_ATTRIBUTION_TITLE
            };
        }
    },
    {
        id: "trustedrouter",
        name: "TrustedRouter",
        attribution: function(ctx) {
            if (ctx.host !== "api.trustedrouter.com")
                return null;
            return {
                "HTTP-Referer": APP_ATTRIBUTION_URL,
                "X-Title": APP_ATTRIBUTION_TITLE
            };
        }
    },
    {
        id: "routerplus",
        name: "RouterPlus",
        attribution: function(ctx) {
            if (!isRouterPlusHost(ctx.host))
                return null;
            return {
                "HTTP-Referer": APP_ATTRIBUTION_URL,
                "X-Title": APP_ATTRIBUTION_TITLE
            };
        }
    },
    {
        id: "poe",
        name: "Poe",
        attribution: function(ctx) {
            if (ctx.host !== "api.poe.com")
                return null;
            return {
                "HTTP-Referer": APP_ATTRIBUTION_URL,
                "X-Title": APP_ATTRIBUTION_TITLE
            };
        }
    },
    {
        id: "aitunnel",
        name: "AITunnel",
        attribution: function(ctx) {
            if (ctx.host !== "api.aitunnel.ru")
                return null;
            return {
                "HTTP-Referer": APP_ATTRIBUTION_URL,
                "X-Title": APP_ATTRIBUTION_TITLE
            };
        }
    },
    {
        id: "cerebras",
        name: "Cerebras",
        attribution: function(ctx) {
            if (ctx.host !== "api.cerebras.ai")
                return null;
            return {
                "X-Cerebras-3rd-Party-Integration": APP_ATTRIBUTION_SLUG
            };
        }
    },
    {
        id: "cohere",
        name: "Cohere",
        attribution: function(ctx) {
            if (ctx.host !== "api.cohere.ai" && ctx.host !== "api.cohere.com")
                return null;
            return {
                "X-Client-Name": APP_ATTRIBUTION_TITLE
            };
        }
    },
    {
        id: "exa",
        name: "Exa",
        attribution: function(ctx) {
            if (ctx.host !== "api.exa.ai" && ctx.host !== "exa.ai" &&
                !(ctx.host.length > 7 && ctx.host.slice(-7) === ".exa.ai"))
                return null;
            return {
                "x-exa-integration": APP_ATTRIBUTION_SLUG
            };
        }
    }
];

// App-attribution headers for supported providers: the app URL and/or display
// name only, never message content. Applied only when opts.attribution === true
// (so a call site that forgets to wire the setting stays header-free). Host
// matches across all providers run before provider-name fallback so an endpoint
// targeting a known host is never mis-attributed by a stale providerName.
function attributionHeadersFor(opts, endpoint) {
    if (!opts || opts.attribution !== true)
        return null;
    var host = hostOf(endpoint);
    var pn = String(opts.providerName || "");
    var hasEndpoint = String(endpoint || "").replace(/^\s+|\s+$/g, "").length > 0;

    function findMatch(allowNameFallback) {
        var ctx = {
            opts: opts,
            endpoint: endpoint,
            host: host,
            providerName: pn,
            allowNameFallback: allowNameFallback
        };
        for (var i = 0; i < ATTRIBUTION_PROVIDERS.length; i++) {
            var p = ATTRIBUTION_PROVIDERS[i];
            if (typeof p.attribution !== "function") continue;
            var headers = p.attribution(ctx);
            if (headers && typeof headers === "object")
                return headers;
        }
        return null;
    }

    if (host) {
        var byHost = findMatch(false);
        if (byHost) return byHost;
    }
    // Only fall back to providerName when endpoint is empty or parsed cleanly;
    // never emit headers when a non-empty URL was rejected by hostOf.
    if (pn && (!hasEndpoint || host))
        return findMatch(true);
    return null;
}

function applyAppAttribution(xhr, opts, endpoint) {
    var headers = attributionHeadersFor(opts, endpoint);
    if (!headers)
        return;
    for (var k in headers) {
        if (Object.prototype.hasOwnProperty.call(headers, k) && headers[k] !== undefined && headers[k] !== null)
            xhr.setRequestHeader(k, String(headers[k]));
    }
}

// Some provider/model combinations reject the `temperature` request field
// outright (OpenAI GPT-5/6 reasoning models: "Unsupported parameter:
// 'temperature' is not supported with this model"; Anthropic Claude Haiku
// 5.x: "temperature is deprecated for this model"). The request fails with
// 400 before any output, so callers can retry without the field. Match only
// "temperature" plus an unsupported/deprecated qualifier so plain validation
// errors ("temperature must be between 0 and 2") are not treated as a
// capability signal.
function isUnsupportedTemperatureError(text) {
    var s = String(text || "").toLowerCase();
    if (s.indexOf("temperature") === -1) return false;
    return /unsupported|not supported|does not support|doesn't support|no longer supported|deprecated|not allowed|not permitted|unrecognized|unknown parameter|invalid parameter/.test(s);
}

// llama.cpp/llama-swap answers HTTP 500 when a model's tool-call arguments are
// cut off mid-JSON, e.g. "Failed to parse tool call arguments as JSON:
// [json.exception.parse_error.101] ... missing closing quote". Treat it as a
// truncated generation (retryable with a larger output budget), not as a
// transport failure. Requires both a tool-call reference and a JSON/parse
// qualifier so unrelated errors do not match.
function isToolCallArgumentParseError(text) {
    var s = String(text || "").toLowerCase();
    if (s.indexOf("tool call") === -1 && s.indexOf("tool_call") === -1) return false;
    return s.indexOf("parse") !== -1 || s.indexOf("json") !== -1;
}

// Proportional fit of (w,h) inside a (maxW,maxH) box. Returns
// {width,height} when scaling is needed, null when the image already fits.
// Single uniform scale factor, so the aspect ratio is always preserved.
function fitWithin(w, h, maxW, maxH) {
    w = Math.floor(Number(w) || 0);
    h = Math.floor(Number(h) || 0);
    maxW = Math.floor(Number(maxW) || 0);
    maxH = Math.floor(Number(maxH) || 0);
    if (w <= 0 || h <= 0 || maxW <= 0 || maxH <= 0) return null;
    if (w <= maxW && h <= maxH) return null;
    var scale = Math.min(maxW / w, maxH / h);
    return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}

// Spectacle one-shot for "screenshot this monitor". Hides nothing itself;
// the caller collapses the popup first and relies on the sleep so the
// compositor unmaps it before Spectacle captures the current monitor.
function monitorScreenshotCommand(dir, file) {
    function q(s) {
        return "'" + String(s).replace(/'/g, "'\\''") + "'";
    }
    return "mkdir -p " + q(dir) + " && sleep 0.4 && spectacle -m -b -n -o " + q(file);
}

// Chat history placement: "sidebar" or "button". "auto" picks the sidebar
// when the view fits both a minimum-width sidebar and a minimum-width chat;
// unknown modes keep the header button.
function historyLayoutFor(mode, width, minSidebarWidth, minChatWidth) {
    if (mode === "sidebar") return "sidebar";
    if (mode !== "auto") return "button";
    return (width >= minSidebarWidth + minChatWidth) ? "sidebar" : "button";
}

// One-line snippet from a raw JSON string fragment, as the history list's
// shell extraction yields it: escapes are still encoded and the text stops
// at the first quote, so an escaped \" leaves a dangling backslash.
function cleanHistoryPreview(raw) {
    var s = String(raw || "");
    var tail = s.match(/\\+$/);
    if (tail && tail[0].length % 2 === 1) s = s.slice(0, -1);
    s = s.replace(/\\(u[0-9a-fA-F]{4}|.)/g, function(m, e) {
        if (e.length === 5) return String.fromCharCode(parseInt(e.slice(1), 16));
        return (e === "n" || e === "r" || e === "t") ? " " : e;
    });
    // head -c can split a multibyte character at the cut.
    s = s.replace(/\uFFFD+$/, "");
    return s.replace(/\s+/g, " ").trim();
}

// Chat summarizer (titles shown in chat history). mode is "off", "initial"
// (summarize the first message only) or "every" (again after every
// `interval` user messages). A chat without a title is always summarized,
// so a failed or never-run summary is retried on the next message.
function shouldSummarizeChat(mode, userCount, interval, hasTitle) {
    if (mode !== "initial" && mode !== "every") return false;
    if (userCount < 1) return false;
    if (!hasTitle) return true;
    if (mode !== "every") return false;
    var n = Math.max(1, Math.floor(interval) || 1);
    return (userCount - 1) % n === 0;
}

var CHAT_SUMMARY_INSTRUCTION = "Summarize this conversation as a title in 5 words or less. Reply with only the title, without quotes or trailing punctuation.";

// User message for the summarizer: the first prompt (capped) plus the first
// 50 characters of up to three of the most recent later messages.
function buildChatSummaryPrompt(userTexts) {
    var texts = (userTexts || []).map(function(t) {
        return String(t || "").replace(/\s+/g, " ").trim();
    });
    if (texts.length === 0) return "";
    var initial = texts[0];
    if (initial.length > 2000) initial = initial.substring(0, 2000) + "…";
    var out = "First user message:\n" + initial;
    var recent = texts.slice(1).slice(-3);
    if (recent.length > 0) {
        out += "\n\nMost recent user messages (truncated):\n" + recent.map(function(t) {
            return "- " + t.substring(0, 50);
        }).join("\n");
    }
    return out + "\n\n" + CHAT_SUMMARY_INSTRUCTION;
}

// First meaningful line of the model's reply, without markdown, quotes,
// a "Title:"/"Summary:" label or trailing punctuation.
function cleanChatSummary(raw) {
    var lines = String(raw || "").split("\n");
    var s = "";
    for (var i = 0; i < lines.length; i++) {
        s = lines[i].replace(/[*_`#>]+/g, " ").replace(/\s+/g, " ").trim();
        if (s) break;
    }
    s = s.replace(/^(title|summary)\s*:\s*/i, "");
    s = s.replace(/^["'“”‘’]+|["'“”‘’]+$/g, "").trim();
    s = s.replace(/[.!?;:,]+$/, "").trim();
    if (s.length > 80) s = s.substring(0, 80).trim() + "…";
    return s;
}

// Chat history day group for a file mtime (seconds), by local calendar day:
// "today", "yesterday", "week" (the five days before that) or "older".
function historyDayGroup(mtimeSec, now) {
    if (!(mtimeSec > 0)) return "older";
    var t = mtimeSec * 1000;
    function dayStart(daysAgo) {
        return new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo).getTime();
    }
    if (t >= dayStart(0)) return "today";
    if (t >= dayStart(1)) return "yesterday";
    if (t >= dayStart(6)) return "week";
    return "older";
}
