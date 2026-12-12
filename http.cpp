#include "config.h"

#ifdef HAVE_WX

extern "C" {
#include "logo.h"
#include "globals.h"
}

#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

#include <wx/protocol/http.h>
#include <wx/stream.h>
#include <wx/string.h>

#ifdef HTTPPOST_DEBUG
#define HTTP_DEBUG(...) do { \
    std::fprintf(stderr, "[httppost] "); \
    std::fprintf(stderr, __VA_ARGS__); \
    std::fprintf(stderr, "\n"); \
} while (0)
#else
#define HTTP_DEBUG(...) do { } while (0)
#endif

namespace {

// Replies are held in memory and copied into one Logo string.
const size_t kMaxResponseBytes = 1024 * 1024;

struct HttpUrl {
    bool valid;
    std::string host;
    unsigned short port;
    std::string path;
};

static HttpUrl parse_http_url(const std::string &url) {
    HttpUrl parsed = {false, "", 80, "/"};
    HTTP_DEBUG("parse_http_url: %s", url.c_str());

    if (url.compare(0, 7, "http://") != 0) {
        HTTP_DEBUG("parse_http_url: unsupported scheme");
        return parsed;
    }

    const std::string authority_and_path = url.substr(7);
    const size_t slash = authority_and_path.find('/');
    std::string authority = slash == std::string::npos
        ? authority_and_path
        : authority_and_path.substr(0, slash);
    parsed.path = slash == std::string::npos
        ? "/"
        : authority_and_path.substr(slash);

    if (authority.empty()) {
        HTTP_DEBUG("parse_http_url: empty authority");
        return parsed;
    }

    if (authority[0] == '[') {
        const size_t close_bracket = authority.find(']');
        if (close_bracket == std::string::npos) {
            HTTP_DEBUG("parse_http_url: malformed IPv6 authority");
            return parsed;
        }
        parsed.host = authority.substr(1, close_bracket - 1);
        if (close_bracket + 1 < authority.size() &&
            authority[close_bracket + 1] == ':') {
            const std::string port_text =
                authority.substr(close_bracket + 2);
            char *end = NULL;
            unsigned long port =
                std::strtoul(port_text.c_str(), &end, 10);
            if (end == port_text.c_str() || *end != '\0' ||
                port == 0 || port > 65535) {
                HTTP_DEBUG("parse_http_url: invalid IPv6 port");
                return parsed;
            }
            parsed.port = static_cast<unsigned short>(port);
        }
    } else {
        const size_t colon = authority.rfind(':');
        if (colon != std::string::npos &&
            authority.find(':') == colon) {
            parsed.host = authority.substr(0, colon);
            const std::string port_text =
                authority.substr(colon + 1);
            char *end = NULL;
            unsigned long port =
                std::strtoul(port_text.c_str(), &end, 10);
            if (end == port_text.c_str() || *end != '\0' ||
                port == 0 || port > 65535) {
                HTTP_DEBUG("parse_http_url: invalid port");
                return parsed;
            }
            parsed.port = static_cast<unsigned short>(port);
        } else {
            parsed.host = authority;
        }
    }

    if (parsed.host.empty()) {
        HTTP_DEBUG("parse_http_url: empty host");
        return parsed;
    }

    parsed.valid = true;
    HTTP_DEBUG("parse_http_url: host=%s port=%u path=%s",
               parsed.host.c_str(), parsed.port, parsed.path.c_str());
    return parsed;
}

static std::string logo_node_to_text(NODE *node) {
    const int length = getstrlen(node);
    std::vector<char> text(static_cast<size_t>(length) + 1);
    noparity_strnzcpy(text.data(), getstrptr(node), length);
    HTTP_DEBUG("logo_node_to_text: length=%d parity_removed",
               length);
    return std::string(text.data(), static_cast<size_t>(length));
}

static NODE *http_error(const char *message) {
    HTTP_DEBUG("error: %s", message);
    NODE *node = make_strnode(const_cast<char *>(message), NULL,
                              static_cast<int>(std::strlen(message)),
                              STRING, strnzcpy);
    if (node == UNBOUND) return UNBOUND;
    err_logo(USER_ERR_MESSAGE, node);
    return UNBOUND;
}

static bool wx_http_post(const HttpUrl &url,
                         const std::string &body,
                         long timeout_seconds,
                         long &status,
                         std::string &response_body,
                         std::string &error) {
    HTTP_DEBUG("wx_http_post: begin host=%s port=%u timeout=%ld",
               url.host.c_str(), url.port, timeout_seconds);

    wxHTTP http;
    http.SetMethod("POST");
    http.SetTimeout(timeout_seconds);
    http.SetHeader("Connection", "close");
    HTTP_DEBUG("wx_http_post: configured method/header/timeout");

    if (!http.SetPostText("application/json",
                          wxString::FromUTF8(body.c_str(),
                                             body.size()))) {
        error = "Could not prepare wxHTTP POST body";
        HTTP_DEBUG("wx_http_post: SetPostText failed");
        return false;
    }
    HTTP_DEBUG("wx_http_post: POST body prepared bytes=%zu",
               body.size());

    wxString wx_host = wxString::FromUTF8(url.host.c_str());
    if (!http.Connect(wx_host, url.port)) {
        status = http.GetResponse();
        error = "Could not connect to HTTP host";
        HTTP_DEBUG("wx_http_post: Connect failed status=%ld",
                   status);
        return false;
    }
    HTTP_DEBUG("wx_http_post: connected");

    wxString wx_path = wxString::FromUTF8(url.path.c_str());
    wxInputStream *stream = http.GetInputStream(wx_path);
    status = http.GetResponse();
    HTTP_DEBUG("wx_http_post: response status=%ld",
               status);

    if (stream == NULL) {
        error = "HTTP server returned no response";
        HTTP_DEBUG("wx_http_post: GetInputStream returned null");
        return false;
    }

    char chunk[4096];
    while (!stream->Eof()) {
        stream->Read(chunk, sizeof(chunk));
        const size_t count = stream->LastRead();
        HTTP_DEBUG("wx_http_post: stream read bytes=%zu", count);
        if (count > 0) {
            if (response_body.size() + count > kMaxResponseBytes) {
                delete stream;
                error = "HTTP response is too large";
                return false;
            }
            response_body.append(chunk, count);
        }
    }
    delete stream;

    HTTP_DEBUG("wx_http_post: complete status=%ld body_bytes=%zu",
               status, response_body.size());
    return true;
}

} // namespace

extern "C" NODE *lhttppost(NODE *args) {
    HTTP_DEBUG("entry");

    NODE *url_node = string_arg(args);
    if (!NOT_THROWING) {
        HTTP_DEBUG("entry: URL argument string conversion failed");
        return UNBOUND;
    }
    NODE *body_node = string_arg(cdr(args));
    if (!NOT_THROWING) {
        HTTP_DEBUG("entry: body argument string conversion failed");
        return UNBOUND;
    }

    std::string url_text = logo_node_to_text(url_node);
    std::string body = logo_node_to_text(body_node);
    HTTP_DEBUG("entry: URL bytes=%zu body bytes=%zu",
               url_text.size(), body.size());

    long timeout_seconds = 180;
    if (cddr(args) != NIL) {
        NODE *timeout_node = pos_int_arg(cddr(args));
        if (!NOT_THROWING) {
            HTTP_DEBUG("entry: timeout argument conversion failed");
            return UNBOUND;
        }
        timeout_seconds = getint(timeout_node);
        if (timeout_seconds <= 0) {
            timeout_seconds = 180;
            HTTP_DEBUG("timeout=0; using default");
        }
    }
    HTTP_DEBUG("entry: timeout=%ld", timeout_seconds);

    HttpUrl url = parse_http_url(url_text);
    if (!url.valid) {
        if (url_text.compare(0, 7, "http://") != 0)
            return http_error("Only http:// URLs are supported");
        return http_error("Malformed HTTP URL");
    }
    if (url.host != "127.0.0.1")
        return http_error("HTTPPOST: only host 127.0.0.1 is supported");

    long status = 0;
    std::string response_body;
    std::string error;
    if (!wx_http_post(url, body, timeout_seconds,
                      status, response_body, error)) {
        HTTP_DEBUG("wx_http_post: failed status=%ld", status);
        if (!error.empty())
            return http_error(error.c_str());
        return http_error("HTTP request failed");
    }

    NODE *body_result = make_strnode(
        const_cast<char *>(response_body.c_str()), NULL,
        static_cast<int>(response_body.size()), STRING, strnzcpy);
    if (body_result == UNBOUND) {
        HTTP_DEBUG("result: make_strnode failed");
        return UNBOUND;
    }

    HTTP_DEBUG("result: status=%ld body_bytes=%zu",
               status, response_body.size());
    return cons(make_intnode(static_cast<FIXNUM>(status)),
                cons(body_result, NIL));
}

#endif
