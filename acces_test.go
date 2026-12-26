package main

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"math/big"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
)

func TestAcces(t *testing.T) {
	dossier = t.TempDir()
	if err := charger(); err != nil {
		t.Fatal(err)
	}
	h := routes()
	f := func(ip, methode, u, origine string) int {
		r := httptest.NewRequest(methode, "https://creche:8443"+u, strings.NewReader(`{"nom":"x","mdp":"Demo-7391x","phrase":"aaaaaaaaaaaaaaaa"}`))
		r.RemoteAddr = ip + ":5000"
		r.Header.Set("X-Poisson", "1")
		r.Header.Set("Origin", origine)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w.Code
	}
	for _, c := range []struct {
		ip, m, u, o string
		n           int
	}{
		{"8.8.8.8", "GET", "/", "", 403},
		{"192.168.1.20", "GET", "/", "", 200},
		{"192.168.1.20", "POST", "/api/premiere", "https://creche:8443", 403},
		{"127.0.0.1", "POST", "/api/premiere", "https://autre.fr", 403},
		{"127.0.0.1", "POST", "/api/premiere", "https://creche:8443", 200},
		{"127.0.0.1", "POST", "/api/premiere", "https://creche:8443", 403},
		{"192.168.1.20", "GET", "/api/col?c=enfants", "", 401},
		{"192.168.1.20", "POST", "/api/oubli", "https://creche:8443", 403},
		{"127.0.0.1", "POST", "/api/oubli", "https://creche:8443", 200},
	} {
		if g := f(c.ip, c.m, c.u, c.o); g != c.n {
			t.Errorf("%v : %d", c, g)
		}
	}
}

func TestCertificatNomAccentue(t *testing.T) {
	k, _ := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	for _, n := range []string{"Crècheportable", "PC crèche", "PC_1", "DESKTOP-1A2B", "", "日本", "É"} {
		d := t.TempDir()
		if _, err := creerCertificat(n, k, big.NewInt(5), filepath.Join(d, "é c.pem"), filepath.Join(d, "k.pem")); err != nil {
			t.Errorf("%q : %v", n, err)
		}
	}
}
