package main

import (
	"crypto/subtle"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"
)

/*
---------- Mode en ligne ----------

	POISSON_EN_LIGNE=1 : le programme tourne chez un hébergeur, derrière son relais HTTPS, et accepte Internet.
	POISSON_CODE : code secret d'au moins 16 caractères, demandé pour créer le premier compte, remettre une
	sauvegarde ou refaire le mot de passe de la direction. À la crèche, être devant l'ordinateur en tient lieu.
*/
var enLigne = os.Getenv("POISSON_EN_LIGNE") == "1"
var codeSecret = strings.TrimSpace(os.Getenv("POISSON_CODE"))

// Le relais de l'hébergeur ajoute l'adresse du visiteur en dernier ; ce qui précède peut être inventé.
func ipRelais(r *http.Request) net.IP {
	v := r.Header.Values("X-Forwarded-For")
	if len(v) == 0 {
		return nil
	}
	s := strings.Split(v[len(v)-1], ",")
	return net.ParseIP(strings.TrimSpace(s[len(s)-1]))
}

// Étapes sensibles : sur l'ordinateur de la crèche, ou en ligne avec le code secret.
func surPlace(w http.ResponseWriter, r *http.Request, refus string) bool {
	if !enLigne {
		if ip := ipDe(r); ip != nil && ip.IsLoopback() && !relaye(r) {
			return true
		}
		non(w, 403, refus)
		return false
	}
	if bloque("code") {
		non(w, 429, "Trop d'essais. Attendez une minute.")
		return false
	}
	if len(codeSecret) < 16 || subtle.ConstantTimeCompare([]byte(decoder(r.Header.Get("X-Code"))), []byte(codeSecret)) != 1 {
		echec("code")
		non(w, 403, "Le code d'installation est incorrect.")
		return false
	}
	return true
}

func httpsSeulement(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/sante" { // contrôle de l'hébergeur
			w.Write([]byte("ok"))
			return
		}
		if r.Header.Get("X-Forwarded-Proto") != "https" {
			http.Redirect(w, r, "https://"+r.Host+r.URL.RequestURI(), http.StatusPermanentRedirect)
			return
		}
		w.Header().Set("Strict-Transport-Security", "max-age=31536000")
		h.ServeHTTP(w, r)
	})
}

func servirEnLigne() {
	if len(codeSecret) < 16 {
		log.Fatal("POISSON_CODE doit contenir au moins 16 caractères.")
	}
	if err := charger(); err != nil {
		log.Fatal("Les données n'ont pas pu être lues : ", err)
	}
	go boucleSauvegarde()
	port := os.Getenv("PORT")
	if port == "" {
		port = portHTTP
	}
	log.Print("Poisson d'Avril en ligne, version ", version, ", port ", port)
	s := &http.Server{Addr: ":" + port, Handler: httpsSeulement(routes()), ReadHeaderTimeout: 10 * time.Second, IdleTimeout: 2 * time.Minute, MaxHeaderBytes: 1 << 16}
	log.Fatal(s.ListenAndServe())
}

// Le navigateur encode le code : un en-tête n'accepte pas les accents.
func decoder(s string) string {
	v, err := url.PathUnescape(s)
	if err != nil {
		return ""
	}
	return strings.TrimSpace(v)
}
