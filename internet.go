package main

import (
	"net"
	"net/http"
	"net/url"
	"regexp"
	"strings"
)

/* ---------- Accès depuis Internet à la version de la crèche ----------
   Un relais (Tailscale Funnel, par exemple) tourne sur le même ordinateur et transmet les visites à localhost:8080.
   Fermé par défaut : la direction écrit l'adresse publique dans la page des comptes, sur l'ordinateur de la crèche. */

// Passé par un relais : jamais traité comme une personne assise devant l'ordinateur.
func relaye(r *http.Request) bool {
	for k := range r.Header {
		k = strings.ToLower(k)
		if strings.HasPrefix(k, "x-forwarded-") || strings.HasPrefix(k, "cf-") || strings.HasPrefix(k, "tailscale-") || k == "forwarded" || k == "x-real-ip" || k == "via" {
			return true
		}
	}
	return false
}
func distantLocal(r *http.Request) bool {
	h, _, _ := net.SplitHostPort(r.RemoteAddr)
	ip := net.ParseIP(h)
	return ip != nil && ip.IsLoopback()
}
func adresseInternet() string { cmu.RLock(); defer cmu.RUnlock(); return regl.Internet }

// La visite vient du relais de cet ordinateur, en HTTPS, à l'adresse choisie par la direction.
func internetOK(r *http.Request) bool {
	a := adresseInternet()
	return a != "" && distantLocal(r) && relaye(r) && strings.EqualFold(r.Host, a) && r.Header.Get("X-Forwarded-Proto") == "https" && ipRelais(r) != nil
}

var reAdresse = regexp.MustCompile(`^[a-z0-9-]{1,63}(\.[a-z0-9-]{1,63})*\.[a-z]{2,63}$`)

// "https://creche.exemple.ts.net/" devient "creche.exemple.ts.net" ; vide pour fermer l'accès.
func lireAdresse(s string) (string, bool) {
	s = strings.ToLower(strings.TrimSpace(s))
	if s == "" {
		return "", true
	}
	if !strings.Contains(s, "://") {
		s = "https://" + s
	}
	u, err := url.Parse(s)
	if err != nil || u.Scheme != "https" || u.Port() != "" || !reAdresse.MatchString(u.Host) {
		return "", false
	}
	return u.Host, true
}

// Au moins 12 caractères pour se connecter depuis Internet.
func fort(m string) bool { return len([]rune(m)) >= 12 }
