package main

import (
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestEnLigne(t *testing.T) {
	dossier, enLigne, codeSecret = t.TempDir(), true, "code-secret-de-test-1"
	echecs = map[string][]time.Time{}
	defer func() { enLigne, codeSecret = false, "" }()
	if err := charger(); err != nil {
		t.Fatal(err)
	}
	h := httpsSeulement(routes())
	f := func(proto, m, u, code, corps string) int {
		r := httptest.NewRequest(m, "http://creche.example"+u, strings.NewReader(corps))
		r.Header.Set("X-Forwarded-For", "127.0.0.1, 8.8.8.8")
		r.Header.Set("X-Forwarded-Proto", proto)
		r.Header.Set("X-Poisson", "1")
		r.Header.Set("Origin", "https://creche.example")
		r.Header.Set("X-Code", code)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w.Code
	}
	d := `{"nom":"x","mdp":"Demo-7391x-long","phrase":"aaaaaaaaaaaaaaaa"}`
	for i, c := range []struct {
		p, m, u, code, corps string
		n                    int
	}{
		{"http", "GET", "/", "", "", 308},
		{"https", "GET", "/", "", "", 200},
		{"https", "GET", "/api/col?c=enfants", "", "", 401},
		{"https", "POST", "/api/premiere", "", d, 403},
		{"https", "POST", "/api/premiere", "faux", d, 403},
		{"https", "POST", "/api/premiere", codeSecret, strings.Replace(d, "-long", "", 1), 400},
		{"https", "POST", "/api/premiere", codeSecret, d, 200},
		{"https", "POST", "/api/premiere", codeSecret, d, 403},
		{"https", "POST", "/api/oubli", "", d, 403},
		{"https", "POST", "/api/oubli", codeSecret, d, 200},
		{"https", "POST", "/api/connexion", "", d, 200},
		{"https", "GET", "/api/comptes", "", "", 401},
	} {
		if g := f(c.p, c.m, c.u, c.code, c.corps); g != c.n {
			t.Errorf("%d %s %s : %d au lieu de %d", i, c.m, c.u, g, c.n)
		}
	}
}
