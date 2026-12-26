// Poisson d'Avril : transmissions de la crèche sur le réseau local.
// Un seul programme : sert l'application, enregistre les données sur ce PC, gère comptes et sauvegardes.
package main

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"embed"
	"encoding/json"
	"encoding/pem"
	"fmt"
	"io"
	"log"
	"math/big"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

//go:embed web
var web embed.FS

// À augmenter à chaque livraison, avec « Version » en bas de web/index.html
const version = "8"

const portHTTP, portHTTPS = "8080", "8443"

var dossier string

func fatal(m string) {
	fmt.Println("\n  " + m + "\n\n  Appuyez sur Entrée pour fermer.")
	fmt.Scanln()
	os.Exit(1)
}

func main() {
	log.SetOutput(os.Stderr)
	log.SetFlags(log.Ltime)
	base := os.Getenv("POISSON_DOSSIER")
	if base == "" {
		b, err := os.UserCacheDir() // Windows : AppData\Local, jamais synchronisé par OneDrive
		if err != nil {
			fatal("Dossier de données introuvable.")
		}
		base = filepath.Join(b, "PoissonDAvril")
	}
	dossier = base
	if err := os.MkdirAll(filepath.Join(dossier, "donnees"), 0o700); err != nil {
		fatal("Impossible de créer le dossier de données : " + err.Error())
	}
	if enLigne {
		servirEnLigne()
		return
	}
	lh, err := net.Listen("tcp", ":"+portHTTP)
	if err != nil {
		v, notre := dejaOuvert()
		if notre && v == version { // double-clic sur l'icône alors que le programme tourne : on ouvre juste la page
			ouvrirNavigateur("http://localhost:" + portHTTP)
			time.Sleep(time.Second)
			return
		}
		if notre { // une autre version tourne encore : on prend sa place
			fmt.Println("\n  Remplacement de l'ancienne version...")
			arreterAutres()
			for i := 0; i < 20 && err != nil; i++ {
				time.Sleep(500 * time.Millisecond)
				lh, err = net.Listen("tcp", ":"+portHTTP)
			}
			if err != nil {
				fatal("L'ancienne version est encore ouverte. Redémarrez l'ordinateur, puis relancez ce programme.")
			}
		} else {
			fatal("Un autre programme utilise déjà le port " + portHTTP + ".")
		}
	}
	ls, err := net.Listen("tcp", ":"+portHTTPS)
	if err != nil {
		fatal("Un autre programme utilise déjà le port " + portHTTPS + ".")
	}
	if err := charger(); err != nil {
		fatal("Les données n'ont pas pu être lues : " + err.Error())
	}
	cert, err := certificat()
	if err != nil {
		fatal("Certificat : " + err.Error())
	}
	resterEveille()
	majInstallee()
	premierRaccourci()
	go boucleSauvegarde()
	h := routes()
	fmt.Println("\n  POISSON D'AVRIL est ouvert (version " + version + ").")
	fmt.Println("\n  Laissez cette fenêtre ouverte : la fermer arrête l'application.")
	fmt.Println("\n  Sur cet ordinateur : http://localhost:" + portHTTP)
	for _, a := range adresses() {
		fmt.Println("  Sur les tablettes  : http://" + a + ":" + portHTTP)
	}
	fmt.Println("\n  Données : " + dossier + "\n")
	srv := func(h http.Handler) *http.Server {
		return &http.Server{Handler: h, ReadHeaderTimeout: 10 * time.Second, IdleTimeout: 2 * time.Minute, MaxHeaderBytes: 1 << 16, ErrorLog: log.New(discard{}, "", 0)}
	}
	go func() {
		s := srv(h)
		s.TLSConfig = &tls.Config{Certificates: []tls.Certificate{cert}, MinVersion: tls.VersionTLS12}
		if err := s.ServeTLS(ls, "", ""); err != nil {
			fatal(err.Error())
		}
	}()
	if os.Getenv("POISSON_SANS_NAVIGATEUR") == "" {
		go func() { time.Sleep(600 * time.Millisecond); ouvrirNavigateur("http://localhost:" + portHTTP) }()
	}
	// En clair : seulement sur ce PC. Les autres appareils sont renvoyés vers la version chiffrée.
	fatal(srv(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if distantLocal(r) && relaye(r) { // venu d'Internet : routes() vérifie l'adresse
			h.ServeHTTP(w, r)
			return
		}
		if distantLocal(r) && hoteLocal(r.Host) {
			h.ServeHTTP(w, r)
			return
		}
		hote, _, err := net.SplitHostPort(r.Host)
		if err != nil {
			hote = r.Host
		}
		http.Redirect(w, r, "https://"+hote+":"+portHTTPS+"/", http.StatusFound)
	})).Serve(lh).Error())
}

type discard struct{}

func (discard) Write(p []byte) (int, error) { return len(p), nil }

func dejaOuvert() (string, bool) {
	c := http.Client{Timeout: 4 * time.Second, Transport: &http.Transport{}}
	r, err := c.Get("http://localhost:" + portHTTP + "/icone.png")
	if err != nil {
		return "", false
	}
	r.Body.Close()
	if r.StatusCode == 200 && r.Header.Get("X-Poisson") == "1" {
		return r.Header.Get("X-Version"), true
	}
	return "", ancienneVersion(&c)
}

// Les toutes premières versions n'ont pas de marque : on reconnaît leur page.
func ancienneVersion(c *http.Client) bool {
	r, err := c.Get("http://localhost:" + portHTTP + "/pages.css")
	if err != nil {
		return false
	}
	defer r.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(r.Body, 64<<10))
	return r.StatusCode == 200 && strings.Contains(string(b), "Baloo 2")
}

// Pose l'icône sur le bureau une seule fois : si elle est supprimée ensuite, on ne la remet pas.
func premierRaccourci() {
	f := filepath.Join(dossier, "icone-posee")
	if _, err := os.Stat(f); err == nil || !surWindows {
		return
	}
	if poserRaccourci() == nil {
		ecrireFichier(f, []byte("1"))
	}
}

func hoteLocal(h string) bool {
	return h == "localhost:"+portHTTP || h == "127.0.0.1:"+portHTTP
}
func ipDe(r *http.Request) net.IP {
	if enLigne {
		return ipRelais(r)
	}
	if distantLocal(r) && relaye(r) {
		return ipRelais(r)
	}
	h, _, _ := net.SplitHostPort(r.RemoteAddr)
	if i := strings.IndexByte(h, '%'); i > 0 {
		h = h[:i]
	}
	return net.ParseIP(h)
}
func adresses() []string {
	var out []string
	ifs, _ := net.Interfaces()
	for _, i := range ifs {
		if i.Flags&net.FlagUp == 0 || i.Flags&net.FlagLoopback != 0 {
			continue
		}
		as, _ := i.Addrs()
		for _, a := range as {
			if n, ok := a.(*net.IPNet); ok && n.IP.To4() != nil && n.IP.IsPrivate() {
				out = append(out, n.IP.String())
			}
		}
	}
	return out
}

func certificat() (tls.Certificate, error) {
	fc, fk := filepath.Join(dossier, "certificat.pem"), filepath.Join(dossier, "certificat-cle.pem")
	if c, err := tls.LoadX509KeyPair(fc, fk); err == nil {
		if x, err := x509.ParseCertificate(c.Certificate[0]); err == nil && time.Until(x.NotAfter) > 30*24*time.Hour {
			return c, nil
		}
	}
	k, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return tls.Certificate{}, err
	}
	n, _ := rand.Int(rand.Reader, new(big.Int).Lsh(big.NewInt(1), 120))
	hote, _ := os.Hostname()
	return creerCertificat(hote, k, n, fc, fk)
}

// Un nom de PC peut contenir des accents (« Crècheportable ») : interdits dans un certificat, on l'omet alors.
var reHote = regexp.MustCompile(`^[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?$`)

func creerCertificat(hote string, k *ecdsa.PrivateKey, n *big.Int, fc, fk string) (tls.Certificate, error) {
	noms := []string{"localhost"}
	if reHote.MatchString(hote) {
		noms = append(noms, hote)
	}
	t := &x509.Certificate{SerialNumber: n, Subject: pkix.Name{CommonName: "Poisson d'Avril"}, NotBefore: time.Now().Add(-time.Hour), NotAfter: time.Now().Add(800 * 24 * time.Hour),
		KeyUsage: x509.KeyUsageDigitalSignature, ExtKeyUsage: []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth}, DNSNames: noms, IPAddresses: []net.IP{net.IPv4(127, 0, 0, 1)}}
	for _, a := range adresses() {
		t.IPAddresses = append(t.IPAddresses, net.ParseIP(a))
	}
	der, err := x509.CreateCertificate(rand.Reader, t, t, &k.PublicKey, k)
	if err != nil {
		return tls.Certificate{}, err
	}
	kb, err := x509.MarshalPKCS8PrivateKey(k)
	if err != nil {
		return tls.Certificate{}, err
	}
	pc, pk := pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der}), pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: kb})
	if err := ecrireFichier(fc, pc); err != nil {
		return tls.Certificate{}, err
	}
	if err := ecrireFichier(fk, pk); err != nil {
		return tls.Certificate{}, err
	}
	return tls.X509KeyPair(pc, pk)
}
func empreinteCert() string {
	b, err := os.ReadFile(filepath.Join(dossier, "certificat.pem"))
	if err != nil {
		return ""
	}
	p, _ := pem.Decode(b)
	if p == nil {
		return ""
	}
	return strings.ToUpper(fmt.Sprintf("% x", sha256.Sum256(p.Bytes)))
}

func ecrireFichier(f string, b []byte) error {
	if err := os.MkdirAll(filepath.Dir(f), 0o700); err != nil {
		return err
	}
	t := f + ".tmp"
	h, err := os.OpenFile(t, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0o600)
	if err != nil {
		return err
	}
	if _, err = h.Write(b); err == nil {
		err = h.Sync()
	}
	if e := h.Close(); err == nil {
		err = e
	}
	if err != nil {
		return err
	}
	return os.Rename(t, f)
}
func ecrireJSON(f string, v any) error {
	b, err := json.Marshal(v)
	if err != nil {
		return err
	}
	return ecrireFichier(f, b)
}
