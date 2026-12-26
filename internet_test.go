package main

import (
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestInternet(t *testing.T) {
	dossier = t.TempDir()
	echecs = map[string][]time.Time{}
	if err := charger(); err != nil {
		t.Fatal(err)
	}
	h := routes()
	const pub = "creche.exemple.ts.net"
	f := func(relais bool, ip, hote, m, u, corps string) int {
		r := httptest.NewRequest(m, "http://"+hote+u, strings.NewReader(corps))
		r.RemoteAddr = ip + ":5000"
		r.Header.Set("X-Poisson", "1")
		r.Header.Set("Origin", "https://"+hote)
		if relais {
			r.Header.Set("X-Forwarded-For", "127.0.0.1, 8.8.8.8")
			r.Header.Set("X-Forwarded-Proto", "https")
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w.Code
	}
	court := `{"nom":"x","mdp":"Demo-7391x","phrase":"aaaaaaaaaaaaaaaa"}`
	long := strings.Replace(court, "7391x", "7391x-long", 1)
	test := func(nom string, voulu, recu int) {
		t.Helper()
		if recu != voulu {
			t.Errorf("%s : %d au lieu de %d", nom, recu, voulu)
		}
	}
	test("fermé par défaut", 403, f(true, "127.0.0.1", pub, "GET", "/", ""))
	test("installation par relais", 403, f(true, "127.0.0.1", "localhost:8080", "POST", "/api/premiere", court))
	test("installation sur place", 200, f(false, "127.0.0.1", "localhost:8080", "POST", "/api/premiere", court))
	regl.Internet = pub
	test("page de connexion", 200, f(true, "127.0.0.1", pub, "GET", "/", ""))
	test("données sans compte", 401, f(true, "127.0.0.1", pub, "GET", "/api/col?c=enfants", ""))
	test("autre adresse", 403, f(true, "127.0.0.1", "autre.exemple.net", "GET", "/", ""))
	test("se dit local", 403, f(true, "127.0.0.1", "localhost:8080", "GET", "/", ""))
	test("faux relais direct", 403, f(true, "8.8.8.8", pub, "GET", "/", ""))
	test("faux relais du Wi-Fi", 403, f(true, "192.168.1.20", pub, "GET", "/", ""))
	test("oubli par Internet", 403, f(true, "127.0.0.1", pub, "POST", "/api/oubli", long))
	test("mot de passe court", 403, f(true, "127.0.0.1", pub, "POST", "/api/connexion", court))
	test("court, sur place", 200, f(false, "192.168.1.20", "192.168.1.9:8443", "POST", "/api/connexion", court))
	test("oubli sur place", 200, f(false, "127.0.0.1", "localhost:8080", "POST", "/api/oubli", long))
	test("mot de passe long", 200, f(true, "127.0.0.1", pub, "POST", "/api/connexion", long))
	for i := 0; i < 5; i++ {
		f(true, "127.0.0.1", pub, "POST", "/api/connexion", strings.Replace(long, "Demo", "Faux", 1))
	}
	test("bloqué après 5 essais", 429, f(true, "127.0.0.1", pub, "POST", "/api/connexion", long))
	for s, ok := range map[string]bool{"https://Creche.exemple.ts.net/": true, "creche.exemple.ts.net": true, "": true, "http://a.fr": false, "https://1.2.3.4": false, "localhost": false, "https://a.fr:99": false} {
		if _, g := lireAdresse(s); g != ok {
			t.Errorf("adresse %q : %v", s, g)
		}
	}
}
